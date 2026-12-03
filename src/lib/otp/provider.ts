import { devOtpEnabled } from "../config";
import { AppError } from "../state";
import { log } from "../logger";

export type OtpChannel = "whatsapp" | "sms";

export interface OtpProvider {
  readonly name: string;
  send(phoneE164: string, code: string, channel?: OtpChannel): Promise<{ devCode?: string; channel: OtpChannel }>;
}

const PROVIDER_TIMEOUT_MS = 5000;

/**
 * Meta WhatsApp Cloud API Provider.
 * Activated when WHATSAPP_API_TOKEN and WHATSAPP_PHONE_NUMBER_ID are configured in environment.
 *
 * When WHATSAPP_OTP_TEMPLATE_NAME is set (recommended for Meta Cloud API outbound OTP),
 * sends an approved Authentication template (`type: "template"`). Otherwise falls back to
 * free-form `type: "text"` (which Meta only delivers inside an active 24h conversation window).
 */
export class WhatsAppCloudProvider implements OtpProvider {
  readonly name = "whatsapp_cloud";
  constructor(
    private token: string,
    private phoneNumberId: string,
    private templateName?: string,
    private templateLang = "en_US",
    private templateHasCopyButton = true,
  ) {}

  async send(phoneE164: string, code: string, channel: OtpChannel = "whatsapp"): Promise<{ devCode?: string; channel: OtpChannel }> {
    const cleanPhone = phoneE164.replace(/\D/g, "");
    const payload = this.templateName
      ? {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: cleanPhone,
          type: "template",
          template: {
            name: this.templateName,
            language: { code: this.templateLang },
            components: [
              {
                type: "body",
                parameters: [{ type: "text", text: code }],
              },
              ...(this.templateHasCopyButton
                ? [
                    {
                      type: "button",
                      sub_type: "url",
                      index: "0",
                      parameters: [{ type: "text", text: code }],
                    },
                  ]
                : []),
            ],
          },
        }
      : {
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: cleanPhone,
          type: "text",
          text: {
            preview_url: false,
            body: `مددگار تصدیقی کوڈ (Madadgaar Code): ${code}\n\nیہ کوڈ کسی کو نہ بتائیں۔ Valid for 5 minutes.`,
          },
        };

    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${this.phoneNumberId}/messages`, {
        method: "POST",
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        console.error("WhatsApp Cloud API delivery failure:", errJson);
        if (devOtpEnabled()) {
          return { devCode: code, channel };
        }
        throw new AppError("Could not deliver verification code via WhatsApp. Please check your number or try SMS.");
      }
      return { channel: "whatsapp" };
    } catch (err: unknown) {
      if (err instanceof AppError) throw err;
      console.error("WhatsApp Cloud API exception:", err);
      if (devOtpEnabled()) {
        return { devCode: code, channel };
      }
      throw new AppError("WhatsApp delivery service is currently unreachable. Please try again shortly.");
    }
  }
}

/**
 * Twilio Provider (Supports both WhatsApp and SMS).
 */
export class TwilioProvider implements OtpProvider {
  readonly name = "twilio";
  constructor(
    private sid: string,
    private token: string,
    private fromWhatsApp?: string,
    private fromSms?: string,
  ) {}

  async send(phoneE164: string, code: string, channel: OtpChannel = "whatsapp"): Promise<{ devCode?: string; channel: OtpChannel }> {
    const isWhatsApp = channel === "whatsapp" && Boolean(this.fromWhatsApp);
    if (!isWhatsApp && !this.fromSms) {
      if (devOtpEnabled()) return { devCode: code, channel };
      throw new AppError("SMS sender number (TWILIO_PHONE_NUMBER) is not configured.");
    }
    const resolvedChannel: OtpChannel = isWhatsApp ? "whatsapp" : "sms";
    const from = isWhatsApp ? `whatsapp:${this.fromWhatsApp}` : this.fromSms!;
    const to = isWhatsApp ? `whatsapp:${phoneE164}` : phoneE164;
    const body = `Maddadgaar verification code: ${code}. Valid for 5 minutes.`;

    try {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${this.sid}/Messages.json`;
      const res = await fetch(url, {
        method: "POST",
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
        headers: {
          Authorization: "Basic " + Buffer.from(`${this.sid}:${this.token}`).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({ From: from, To: to, Body: body }).toString(),
      });
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        console.error("Twilio send failure:", errText);
        if (devOtpEnabled()) {
          return { devCode: code, channel: resolvedChannel };
        }
        throw new AppError("Could not deliver verification SMS. Please check your mobile number.");
      }
      return { channel: resolvedChannel };
    } catch (err: unknown) {
      if (err instanceof AppError) throw err;
      console.error("Twilio exception:", err);
      if (devOtpEnabled()) {
        return { devCode: code, channel: resolvedChannel };
      }
      throw new AppError("SMS delivery service is currently unreachable. Please try again shortly.");
    }
  }
}

/**
 * Resilient multi-provider chain: tries providers in priority order and falls back
 * seamlessly (e.g. Meta WhatsApp Cloud -> Twilio SMS) if the primary provider fails or times out.
 */
export class FallbackOtpProvider implements OtpProvider {
  readonly name: string;
  constructor(private providers: OtpProvider[]) {
    this.name = providers.map((p) => p.name).join("->");
  }

  async send(phoneE164: string, code: string, channel: OtpChannel = "whatsapp"): Promise<{ devCode?: string; channel: OtpChannel }> {
    // If user explicitly requested SMS and Twilio is in the chain, try Twilio first.
    const ordered =
      channel === "sms"
        ? [...this.providers].sort((a, b) => (a.name === "twilio" ? -1 : b.name === "twilio" ? 1 : 0))
        : this.providers;

    let lastErr: unknown = null;
    for (let i = 0; i < ordered.length; i++) {
      const provider = ordered[i];
      const attemptChannel: OtpChannel = i > 0 && provider.name === "twilio" ? "sms" : channel;
      try {
        return await provider.send(phoneE164, code, attemptChannel);
      } catch (err) {
        lastErr = err;
        log.warn("otp_provider_fallback", {
          failedProvider: provider.name,
          nextProvider: ordered[i + 1]?.name ?? null,
        });
      }
    }
    throw lastErr instanceof Error
      ? lastErr
      : new AppError("Could not deliver verification code right now. Please try again shortly.");
  }
}

const devProvider: OtpProvider = {
  name: "development",
  async send(_phone, code, channel = "whatsapp") {
    if (!devOtpEnabled()) {
      throw new AppError("Verification provider is not configured for production delivery.");
    }
    return { devCode: code, channel };
  },
};

export function getOtpProvider(): OtpProvider | null {
  const env = process.env;
  const configured: OtpProvider[] = [];

  if (env.WHATSAPP_API_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID) {
    configured.push(
      new WhatsAppCloudProvider(
        env.WHATSAPP_API_TOKEN,
        env.WHATSAPP_PHONE_NUMBER_ID,
        env.WHATSAPP_OTP_TEMPLATE_NAME?.trim() || undefined,
        env.WHATSAPP_OTP_TEMPLATE_LANG?.trim() || "en_US",
        env.WHATSAPP_OTP_TEMPLATE_HAS_BUTTON !== "false",
      ),
    );
  }
  if (env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN) {
    configured.push(
      new TwilioProvider(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN, env.TWILIO_WHATSAPP_FROM, env.TWILIO_PHONE_NUMBER),
    );
  }

  if (configured.length > 1) return new FallbackOtpProvider(configured);
  if (configured.length === 1) return configured[0];

  // If we are in local dev and ENABLE_DEV_OTP is explicitly enabled:
  if (devOtpEnabled()) {
    return devProvider;
  }
  // Otherwise in production without providers, return null so caller throws AppError
  return null;
}
