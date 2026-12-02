import { q, one, Db, isPostgresAvailable } from "./db";
import { log } from "./logger";
import { store } from "./store";
import { emitRealtimeEvent } from "./events";
import { AppError } from "./state";

/**
 * Notification abstraction. In-app rows are always written and pushed to connected SSE clients.
 * - Mobile Push (Expo Push Service → FCM on Android / APNs on iOS) is active whenever the user
 *   has registered an active mobile push token and has not disabled `notification_prefs.push`.
 * - Optional WhatsApp delivery is ONLY active when WHATSAPP_API_TOKEN + WHATSAPP_PHONE_NUMBER_ID
 *   are configured AND the recipient has explicitly opted in (`notification_prefs.whatsapp = true`).
 *
 * Content rule: bodies must never contain exact addresses or phone numbers.
 */
export interface ExternalNotificationOptions {
  /** Approved Meta WhatsApp template parameters (used when WHATSAPP_ALERT_TEMPLATE_NAME is configured). */
  templateParams?: string[];
  jobId?: string;
  refType?: string | null;
  refId?: string | null;
  notificationType?: string;
}

export interface NotificationChannel {
  readonly name: "whatsapp" | "push" | "sms";
  deliver(userId: string, title: string, body: string, opts?: ExternalNotificationOptions): Promise<boolean>;
}

export function whatsappNotificationsConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
}

const EXPO_PUSH_TOKEN_RE = /^(ExponentPushToken|ExpoPushToken)\[[^\]]{10,200}\]$/;

export function isValidExpoPushToken(token: string): boolean {
  return EXPO_PUSH_TOKEN_RE.test(token.trim());
}

export async function registerPushToken(
  userId: string,
  rawToken: string,
  platform: "android" | "ios",
  deviceName?: string | null,
): Promise<void> {
  const token = (rawToken || "").trim();
  if (!isValidExpoPushToken(token)) {
    throw new AppError("Invalid push notification token format.", "bad_request");
  }
  if (platform !== "android" && platform !== "ios") {
    throw new AppError("Platform must be android or ios.", "bad_request");
  }
  const cleanDevice = deviceName ? deviceName.trim().slice(0, 100) : null;

  if (!(await isPostgresAvailable())) {
    store.registerPushToken(userId, token, platform, cleanDevice);
    return;
  }

  await q(
    `INSERT INTO device_push_tokens (user_id, expo_push_token, platform, device_name, active, last_seen_at)
     VALUES ($1, $2, $3, $4, true, now())
     ON CONFLICT (expo_push_token)
     DO UPDATE SET user_id = EXCLUDED.user_id, platform = EXCLUDED.platform, device_name = EXCLUDED.device_name,
                   active = true, last_seen_at = now()`,
    [userId, token, platform, cleanDevice],
  );
}

export async function unregisterPushToken(userId: string, rawToken: string): Promise<void> {
  const token = (rawToken || "").trim();
  if (!token) return;
  if (!(await isPostgresAvailable())) {
    store.unregisterPushToken(userId, token);
    return;
  }
  await q(
    `UPDATE device_push_tokens SET active = false WHERE user_id = $1 AND expo_push_token = $2`,
    [userId, token],
  );
}

/** Builds privacy-safe Expo Push messages (never includes phone numbers or street addresses). */
export function buildExpoPushMessages(
  tokens: string[],
  title: string,
  body: string,
  opts?: ExternalNotificationOptions,
): Array<Record<string, unknown>> {
  const jobId = opts?.jobId || (opts?.refType === "job" ? opts?.refId ?? undefined : undefined);
  return tokens.map((to) => ({
    to,
    sound: "default",
    title: title.slice(0, 100),
    body: body.slice(0, 220),
    channelId: "madadgaar-alerts",
    priority: "high",
    data: {
      screen: jobId ? "job" : "notifications",
      jobId: jobId ?? null,
      refType: opts?.refType ?? (jobId ? "job" : null),
      refId: opts?.refId ?? jobId ?? null,
      type: opts?.notificationType ?? "notification",
    },
  }));
}

/** Builds a Meta WhatsApp Cloud API payload: uses approved `template` when configured, or `text` fallback. */
export function buildWhatsAppPayload(
  toPhone: string,
  title: string,
  body: string,
  opts?: ExternalNotificationOptions,
  templateName = process.env.WHATSAPP_ALERT_TEMPLATE_NAME || "",
  templateLang = process.env.WHATSAPP_ALERT_TEMPLATE_LANG || "en",
): Record<string, unknown> {
  if (templateName.trim()) {
    const params = (opts?.templateParams && opts.templateParams.length > 0
      ? opts.templateParams
      : [title, body]
    ).map((text) => ({ type: "text", text: text.slice(0, 120) }));

    return {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: toPhone,
      type: "template",
      template: {
        name: templateName.trim(),
        language: { code: templateLang },
        components: [{ type: "body", parameters: params }],
      },
    };
  }

  return {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: toPhone,
    type: "text",
    text: {
      preview_url: false,
      body: `Madadgaar: ${title}\n${body}`,
    },
  };
}

class WhatsAppNotificationChannel implements NotificationChannel {
  readonly name = "whatsapp" as const;

  async deliver(userId: string, title: string, body: string, opts?: ExternalNotificationOptions): Promise<boolean> {
    const token = process.env.WHATSAPP_API_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    if (!token || !phoneNumberId) return false;
    if (!(await isPostgresAvailable())) return false;

    const recipient = await one<{ phone: string; want_wa: boolean }>(
      `SELECT phone, COALESCE((notification_prefs->>'whatsapp')::boolean, false) AS want_wa
       FROM users WHERE id=$1 AND deleted_at IS NULL AND account_status='active'`,
      [userId],
    );
    if (!recipient || !recipient.want_wa || !recipient.phone) return false;

    const cleanPhone = recipient.phone.replace(/\D/g, "");
    if (!cleanPhone) return false;

    const payload = buildWhatsAppPayload(cleanPhone, title, body, opts);
    const res = await fetch(`https://graph.facebook.com/v19.0/${phoneNumberId}/messages`, {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    return res.ok;
  }
}

class ExpoPushNotificationChannel implements NotificationChannel {
  readonly name = "push" as const;

  async deliver(userId: string, title: string, body: string, opts?: ExternalNotificationOptions): Promise<boolean> {
    // Allow disabling outbound push requests cleanly during automated unit tests
    if (process.env.DISABLE_OUTBOUND_PUSH === "true") return false;

    let tokens: string[] = [];
    if (!(await isPostgresAvailable())) {
      const prefs = store.notificationPrefs.get(userId);
      if (prefs && prefs.push === false) return false;
      const wp = store.workerProfiles.get(userId);
      if (opts?.notificationType === "job_match" && wp?.paused_until && wp.paused_until > new Date()) return false;
      tokens = store.listActivePushTokens(userId).map((t) => t.expo_push_token);
    } else {
      const userRow = await one<{ want_push: boolean }>(
        `SELECT ((notification_prefs->>'push')::boolean IS NOT FALSE) AS want_push
         FROM users WHERE id=$1 AND deleted_at IS NULL AND account_status='active'`,
        [userId],
      );
      if (!userRow || !userRow.want_push) return false;
      const rows = await q<{ expo_push_token: string }>(
        `SELECT expo_push_token FROM device_push_tokens WHERE user_id=$1 AND active=true ORDER BY last_seen_at DESC LIMIT 5`,
        [userId],
      );
      tokens = rows.map((r) => r.expo_push_token);
    }

    if (tokens.length === 0) return false;

    const messages = buildExpoPushMessages(tokens, title, body, opts);
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messages),
    });
    return res.ok;
  }
}

const channels: NotificationChannel[] = [
  new ExpoPushNotificationChannel(),
  new WhatsAppNotificationChannel(),
];

export async function deliverExternalNotification(
  userId: string,
  title: string,
  body: string,
  opts?: ExternalNotificationOptions,
): Promise<void> {
  for (const ch of channels) {
    if (ch.name === "whatsapp" && !whatsappNotificationsConfigured()) continue;
    try {
      await ch.deliver(userId, title, body, opts);
    } catch (e) {
      log.warn("notify_channel_failed", { channel: ch.name, err: e });
    }
  }
}

export async function notify(
  userId: string,
  type: string,
  title: string,
  body: string,
  ref?: { type: string; id: string },
  db?: Db,
): Promise<void> {
  const jobId = ref?.type === "job" ? ref.id : undefined;

  if (!(await isPostgresAvailable())) {
    store.notify(userId, type, title, body, ref);
    emitRealtimeEvent({ type: "notification", userId, jobId });
    void deliverExternalNotification(userId, title, body, {
      jobId,
      refType: ref?.type ?? null,
      refId: ref?.id ?? null,
      notificationType: type,
    }).catch(() => undefined);
    return;
  }

  await q(
    `INSERT INTO notifications (user_id, type, title, body, ref_type, ref_id) VALUES ($1,$2,$3,$4,$5,$6)`,
    [userId, type, title, body, ref?.type ?? null, ref?.id ?? null],
    db,
  );
  emitRealtimeEvent({ type: "notification", userId, jobId });

  await deliverExternalNotification(userId, title, body, {
    jobId,
    refType: ref?.type ?? null,
    refId: ref?.id ?? null,
    notificationType: type,
  });
}
