import { createHmac, randomBytes, randomInt, timingSafeEqual, createHash } from "crypto";
import { cookies, headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import * as React from "react";
import { one, q, tx, isPostgresAvailable } from "./db";

const reactCache = typeof (React as any).cache === "function" ? (React as any).cache : <T extends (...args: any[]) => any>(fn: T): T => fn;
import { getAdminPhones, DEMO_ACCOUNTS, demoAccountsEnabled, isProductionEnv, sessionSecret } from "./config";
import { getOtpProvider, OtpChannel } from "./otp/provider";
import { rateLimit } from "./ratelimit";
import { normalizePkPhone } from "./phone";
import { AppError } from "./state";
import { audit } from "./audit";
import { store } from "./store";

const COOKIE = "kl_session";
const SESSION_DAYS = 30;
const OTP_TTL_MIN = 5;

export type SessionUser = {
  id: string;
  phone: string;
  display_name: string | null;
  is_customer: boolean;
  is_worker: boolean;
  is_admin: boolean;
  account_status: "active" | "suspended" | "banned";
  status_reason: string | null;
  suspended_until: Date | null;
};

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const hmac = (s: string) => createHmac("sha256", sessionSecret()).update(s).digest("hex");

function clientIp(): string {
  try {
    const h = headers();
    return (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "unknown").trim();
  } catch {
    return "unknown";
  }
}

export async function requestOtp(rawPhone: string, channel: OtpChannel = "whatsapp"): Promise<{ phone: string; devCode?: string; channel: OtpChannel }> {
  const phone = normalizePkPhone(rawPhone);
  if (!phone) throw new AppError("Enter a valid Pakistani mobile number, e.g. 0300 1234567.");
  const provider = getOtpProvider();
  if (!provider) {
    throw new AppError(
      isProductionEnv()
        ? "Sign-in is not available yet: no verification provider is configured for this deployment."
        : "No OTP provider is enabled. Set ENABLE_DEV_OTP=true for local development.",
    );
  }
  await rateLimit(`otp_req_phone:${phone}`, 3, 600);
  await rateLimit(`otp_req_ip:${clientIp()}`, 10, 600);
  await rateLimit("otp_req_global", 120, 3600); // Global cap: max 120 OTP deliveries per hour to mitigate toll fraud

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  if (!(await isPostgresAvailable())) {
    store.recordOtp(phone, hmac(phone + ":" + code), OTP_TTL_MIN);
    const res = await provider.send(phone, code, channel);
    return { phone, devCode: res.devCode, channel: res.channel };
  }

  await q(
    `INSERT INTO otp_codes (phone, code_hash, expires_at) VALUES ($1,$2, now() + ($3 || ' minutes')::interval)`,
    [phone, hmac(phone + ":" + code), String(OTP_TTL_MIN)],
  );
  const res = await provider.send(phone, code, channel);
  return { phone, devCode: res.devCode, channel: res.channel };
}

export async function verifyOtpWithToken(
  rawPhone: string,
  code: string,
  opts: { setCookie?: boolean } = { setCookie: true },
): Promise<{ user: SessionUser; token: string }> {
  const phone = normalizePkPhone(rawPhone);
  if (!phone || !/^\d{6}$/.test(code)) throw new AppError("Enter the 6-digit code.");
  await rateLimit(`otp_verify_phone:${phone}`, 8, 600);
  await rateLimit(`otp_verify_ip:${clientIp()}`, 30, 600);

  const prod = isProductionEnv();
  const admins = getAdminPhones();

  if (!(await isPostgresAvailable())) {
    const userId = store.consumeOtp(phone, code, (raw) => hmac(raw));
    const u = store.getUserById(userId);
    if (!u) throw new AppError("Account could not be loaded.");
    if (admins.includes(phone)) {
      u.is_admin = true;
      store.users.set(userId, u);
    }
    const token = randomBytes(32).toString("hex");
    store.saveSession(userId, sha256(token), SESSION_DAYS);
    if (opts.setCookie !== false) {
      try {
        cookies().set(COOKIE, token, {
          httpOnly: true,
          secure: prod,
          sameSite: "lax",
          path: "/",
          maxAge: SESSION_DAYS * 86400,
        });
      } catch {
        // Safe when called outside a cookie-writable context
      }
    }
    return {
      token,
      user: {
        id: u.id,
        phone: u.phone,
        display_name: u.display_name,
        is_customer: u.is_customer,
        is_worker: u.is_worker,
        is_admin: u.is_admin,
        account_status: u.account_status,
        status_reason: u.status_reason,
        suspended_until: u.suspended_until,
      },
    };
  }

  const row = await one<{ id: string; code_hash: string; attempts: number }>(
    `SELECT id, code_hash, attempts FROM otp_codes
     WHERE phone=$1 AND consumed_at IS NULL AND expires_at > now()
     ORDER BY created_at DESC LIMIT 1`,
    [phone],
  );
  if (!row || row.attempts >= 5) throw new AppError("That code has expired. Request a new one.");
  await q("UPDATE otp_codes SET attempts = attempts + 1 WHERE id=$1", [row.id]);

  const a = Buffer.from(row.code_hash);
  const b = Buffer.from(hmac(phone + ":" + code));
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new AppError("Incorrect code.");

  const userId = await tx(async (c) => {
    await q("UPDATE otp_codes SET consumed_at=now() WHERE id=$1", [row.id], c);
    let u = await one<{ id: string }>("SELECT id FROM users WHERE phone=$1 AND deleted_at IS NULL", [phone], c);
    if (!u) {
      u = await one<{ id: string }>(
        `INSERT INTO users (phone, phone_verified_at) VALUES ($1, now()) RETURNING id`,
        [phone],
        c,
      );
      await audit(u!.id, "user.created", "user", u!.id, {}, c);
    } else {
      await q("UPDATE users SET phone_verified_at = COALESCE(phone_verified_at, now()), updated_at=now() WHERE id=$1", [u.id], c);
    }
    if (admins.includes(phone)) await q("UPDATE users SET is_admin=true WHERE id=$1", [u!.id], c);
    return u!.id;
  });

  const token = randomBytes(32).toString("hex");
  await q(
    `INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1,$2, now() + ($3 || ' days')::interval)`,
    [userId, sha256(token), String(SESSION_DAYS)],
  );
  if (opts.setCookie !== false) {
    try {
      cookies().set(COOKIE, token, {
        httpOnly: true,
        secure: prod,
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_DAYS * 86400,
      });
    } catch {
      // Safe when called outside a cookie-writable context
    }
  }

  const sessionUser = await one<SessionUser>(
    `SELECT id, phone, display_name, is_customer, is_worker, is_admin, account_status, status_reason, suspended_until
     FROM users WHERE id=$1 AND deleted_at IS NULL`,
    [userId],
  );
  if (!sessionUser) throw new AppError("Failed to initialize session.");
  return { user: sessionUser, token };
}

export async function verifyOtp(rawPhone: string, code: string): Promise<SessionUser> {
  const { user } = await verifyOtpWithToken(rawPhone, code, { setCookie: true });
  return user;
}

export async function loginAsDemoUserWithToken(
  rawPhone: string,
  opts: { setCookie?: boolean } = { setCookie: true },
): Promise<{ user: SessionUser; token: string }> {
  if (!demoAccountsEnabled()) {
    throw new AppError("Demo sign-in is disabled in production.", "forbidden");
  }
  const phone = normalizePkPhone(rawPhone);
  if (!phone) throw new AppError("Invalid phone number.");
  const isAllowedDemo = DEMO_ACCOUNTS.some((d) => normalizePkPhone(d.phone) === phone);
  if (!isAllowedDemo) {
    throw new AppError("Demo sign-in is restricted to predefined demo accounts.", "forbidden");
  }

  const prod = isProductionEnv();
  const admins = getAdminPhones();

  if (!(await isPostgresAvailable())) {
    let u = store.getUserByPhone(phone);
    if (!u) {
      const newId = `u-${Date.now()}-${randomBytes(4).toString("hex")}`;
      const now = new Date();
      u = {
        id: newId,
        phone,
        phone_verified_at: now,
        display_name: null,
        is_customer: true,
        is_worker: false,
        is_admin: admins.includes(phone),
        account_status: "active",
        status_reason: null,
        suspended_until: null,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      };
      store.users.set(newId, u);
    }
    if (admins.includes(phone) && !u.is_admin) {
      u.is_admin = true;
      store.users.set(u.id, u);
    }
    const token = randomBytes(32).toString("hex");
    store.saveSession(u.id, sha256(token), SESSION_DAYS);
    if (opts.setCookie !== false) {
      try {
        cookies().set(COOKIE, token, {
          httpOnly: true,
          secure: prod,
          sameSite: "lax",
          path: "/",
          maxAge: SESSION_DAYS * 86400,
        });
      } catch {}
    }
    return {
      token,
      user: {
        id: u.id,
        phone: u.phone,
        display_name: u.display_name,
        is_customer: u.is_customer,
        is_worker: u.is_worker,
        is_admin: u.is_admin,
        account_status: u.account_status,
        status_reason: u.status_reason,
        suspended_until: u.suspended_until,
      },
    };
  }

  let dbUser = await one<{ id: string }>("SELECT id FROM users WHERE phone=$1 AND deleted_at IS NULL", [phone]);
  const isWorkerPhone = ["+923004445566", "+923007778899"].includes(phone);
  const displayName =
    phone === "+923001112233" ? "Tariq (Customer)"
    : phone === "+923004445566" ? "Rashid (Electrician)"
    : phone === "+923007778899" ? "Akram (Plumber)"
    : phone === "+923001234567" ? "Fatima (Moderator)"
    : null;

  if (!dbUser) {
    dbUser = await one<{ id: string }>(
      `INSERT INTO users (phone, phone_verified_at, display_name, is_customer, is_worker)
       VALUES ($1, now(), $2, true, $3) RETURNING id`,
      [phone, displayName, isWorkerPhone],
    );
  } else {
    await q(
      `UPDATE users SET phone_verified_at = COALESCE(phone_verified_at, now()),
                        display_name = COALESCE(display_name, $2),
                        is_worker = (is_worker OR $3)
       WHERE id=$1`,
      [dbUser.id, displayName, isWorkerPhone]
    );
  }

  if (isWorkerPhone && dbUser) {
    await q(
      `INSERT INTO worker_profiles (user_id, bio, experience_years, accepting_bids)
       VALUES ($1, $2, 5, true)
       ON CONFLICT (user_id) DO UPDATE SET accepting_bids=true`,
      [dbUser.id, `${displayName} · Verified Provider in Lahore`]
    );
    await q(
      `INSERT INTO worker_categories (user_id, category_id)
       SELECT $1, id FROM service_categories WHERE slug='plumbing' OR slug='electrical'
       ON CONFLICT DO NOTHING`,
      [dbUser.id]
    );
    await q(
      `INSERT INTO worker_areas (user_id, area_id)
       SELECT $1, id FROM service_areas WHERE name='Gulberg'
       ON CONFLICT DO NOTHING`,
      [dbUser.id]
    );
  }

  if (admins.includes(phone)) {
    await q("UPDATE users SET is_admin=true WHERE id=$1", [dbUser!.id]);
  }
  const token = randomBytes(32).toString("hex");
  await q(
    `INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1,$2, now() + ($3 || ' days')::interval)`,
    [dbUser!.id, sha256(token), String(SESSION_DAYS)],
  );
  if (opts.setCookie !== false) {
    try {
      cookies().set(COOKIE, token, {
        httpOnly: true,
        secure: prod,
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_DAYS * 86400,
      });
    } catch {}
  }

  const refreshed = await one<SessionUser>(
    `SELECT id, phone, display_name, is_customer, is_worker, is_admin, account_status, status_reason, suspended_until
     FROM users WHERE id=$1 AND deleted_at IS NULL`,
    [dbUser!.id],
  );
  if (!refreshed) throw new AppError("Failed to initialize session.");
  return { user: refreshed, token };
}

export async function loginAsDemoUser(rawPhone: string): Promise<SessionUser> {
  const { user } = await loginAsDemoUserWithToken(rawPhone, { setCookie: true });
  return user;
}

function extractSessionToken(): string | null {
  try {
    const cookieVal = cookies().get(COOKIE)?.value;
    if (cookieVal) return cookieVal;
  } catch {
    // Not in a cookie request context
  }
  try {
    const authHeader = headers().get("authorization") || headers().get("Authorization");
    if (authHeader && /^Bearer\s+([0-9a-f]{32,128})$/i.test(authHeader.trim())) {
      return authHeader.trim().replace(/^Bearer\s+/i, "");
    }
  } catch {
    // Not in a headers request context
  }
  return null;
}

export async function logout(): Promise<void> {
  const t = extractSessionToken();
  if (t) {
    if (!(await isPostgresAvailable())) {
      store.deleteSession(sha256(t));
    } else {
      await q("DELETE FROM sessions WHERE token_hash=$1", [sha256(t)]);
    }
  }
  try {
    cookies().delete(COOKIE);
  } catch {
    // Safe for Bearer-only API logout
  }
}

export async function getUserFromToken(token: string | null): Promise<SessionUser | null> {
  if (!token) return null;

  if (!(await isPostgresAvailable())) {
    const u = store.getUserBySession(sha256(token));
    if (!u) return null;
    if (u.account_status === "suspended" && u.suspended_until && u.suspended_until < new Date()) {
      const live = store.users.get(u.id);
      if (live) {
        live.account_status = "active";
        live.status_reason = null;
        live.suspended_until = null;
        live.updated_at = new Date();
      }
      store.audit(null, "user.suspension_lapsed", "user", u.id);
      u.account_status = "active";
      u.status_reason = null;
      u.suspended_until = null;
    }
    return {
      id: u.id,
      phone: u.phone,
      display_name: u.display_name,
      is_customer: u.is_customer,
      is_worker: u.is_worker,
      is_admin: u.is_admin,
      account_status: u.account_status,
      status_reason: u.status_reason,
      suspended_until: u.suspended_until,
    };
  }

  const u = await one<SessionUser>(
    `SELECT u.id, u.phone, u.display_name, u.is_customer, u.is_worker, u.is_admin,
            u.account_status, u.status_reason, u.suspended_until
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash=$1 AND s.expires_at > now() AND u.deleted_at IS NULL`,
    [sha256(token)],
  );
  if (!u) return null;
  if (u.account_status === "suspended" && u.suspended_until && u.suspended_until < new Date()) {
    await q("UPDATE users SET account_status='active', status_reason=NULL, suspended_until=NULL WHERE id=$1", [u.id]);
    await audit(null, "user.suspension_lapsed", "user", u.id);
    u.account_status = "active";
  }
  return u;
}

export const getUser = reactCache(async (): Promise<SessionUser | null> => {
  return getUserFromToken(extractSessionToken());
});

/** For JSON REST APIs: throws HTTP 401/403 AppErrors instead of Next.js HTML redirects. */
export async function requireApiUser(): Promise<SessionUser> {
  const u = await getUserFromToken(extractSessionToken());
  if (!u) throw new AppError("Authentication required.", "unauthorized");
  return u;
}

export async function requireApiActive(): Promise<SessionUser> {
  const u = await requireApiUser();
  if (u.account_status !== "active") {
    throw new AppError("Your account is restricted. You can't do this. See your account screen to appeal.", "forbidden");
  }
  return u;
}

export async function requireApiWorker(): Promise<SessionUser> {
  const u = await requireApiActive();
  if (!u.is_worker) throw new AppError("Create a provider profile first.", "forbidden");
  return u;
}

export async function requireApiAdmin(): Promise<SessionUser> {
  const u = await requireApiUser();
  if (!u.is_admin || u.account_status !== "active") throw new AppError("Not found.", "not_found");
  return u;
}

/** For pages: any signed-in user (even restricted ones, who can still read/appeal). */
export async function requireUser(returnPath?: string): Promise<SessionUser> {
  const u = await getUser();
  if (!u) {
    if (returnPath && returnPath.startsWith("/") && !returnPath.startsWith("//")) {
      redirect(`/login?next=${encodeURIComponent(returnPath)}`);
    }
    redirect("/login");
  }
  return u;
}

/** For mutations that create content or contact others: blocks suspended/banned accounts. */
export async function requireActive(): Promise<SessionUser> {
  const u = await requireUser();
  if (u.account_status !== "active") {
    throw new AppError("Your account is restricted. You can't do this. See your account page to appeal.", "forbidden");
  }
  if (!u.display_name) redirect("/account?setup=1");
  return u;
}

export async function requireWorker(): Promise<SessionUser> {
  const u = await requireActive();
  if (!u.is_worker) throw new AppError("Create a worker profile first.", "forbidden");
  return u;
}

/** Admin pages 404 for non-admins so their existence isn't advertised. */
export async function requireAdmin(): Promise<SessionUser> {
  const u = await getUser();
  if (!u || !u.is_admin || u.account_status !== "active") notFound();
  return u;
}
