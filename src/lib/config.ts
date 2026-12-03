/**
 * Central configuration. Everything environment-driven is read here so that safety rules
 * (e.g. dev OTP never in production) live in exactly one place.
 */
const env = process.env;

const rawAppName = (env.NEXT_PUBLIC_APP_NAME || "").trim();
export const appName =
  !rawAppName || rawAppName === "مدد (Maddad)" || rawAppName === "مددگار (Maddadgaar)"
    ? "Madadgaar"
    : rawAppName;
export const isProd = env.NODE_ENV === "production";
export const isProductionEnv = () => process.env.NODE_ENV === "production";
export const appUrl = env.APP_URL || "http://localhost:3000";
export const supportEmail = env.SUPPORT_EMAIL || "";

export const TIMEZONE = "Asia/Karachi";
export const ACTIVE_CITY_SLUG = "lahore";

function isLocalUrl(u: string): boolean {
  try {
    const h = new URL(u).hostname;
    return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
  } catch {
    return false;
  }
}

/**
 * Dev OTP shows the code on screen. It is enabled only when ALL are true:
 * explicit flag, non-production build, and APP_URL pointing at localhost.
 */
export function devOtpEnabled(): boolean {
  return process.env.ENABLE_DEV_OTP === "true" && !isProductionEnv() && isLocalUrl(process.env.APP_URL || appUrl);
}

/** Fictional pilot personas. Only these numbers can ever use one-click demo sign-in. */
export const DEMO_ACCOUNTS = [
  { phone: "0300 1112233", name: "Tariq (demo customer)", role: "Customer", blurb: "Post requests and compare quotes" },
  { phone: "0300 4445566", name: "Rashid (demo provider)", role: "Provider", blurb: "Browse and quote on local requests" },
  { phone: "0300 7778899", name: "Akram (demo provider)", role: "Provider", blurb: "Browse and quote on Lahore services" },
  { phone: "0300 1234567", name: "Fatima (demo moderator)", role: "Moderator", blurb: "Review the reports queue" },
] as const;

/**
 * One-click demo accounts are available in local development only by default.
 * In production builds, demo login stays disabled unless both explicit staging flags are set.
 */
export function demoAccountsEnabled(): boolean {
  if (isProductionEnv()) {
    return process.env.ENABLE_DEMO_ACCOUNTS === "true" && process.env.ALLOW_PROD_DEMO_ACCOUNTS === "true";
  }
  return true;
}

export function sessionSecret(): string {
  const s = process.env.SESSION_SECRET || "";
  if (s.length < 32) {
    if (isProductionEnv()) throw new Error("SESSION_SECRET must be set (>= 32 chars) in production.");
    // Development fallback only; random per process so nothing predictable is persisted.
    return (globalThis as { __devSecret?: string }).__devSecret ??=
      Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return s;
}

const DEMO_PHONE_LAST7 = DEMO_ACCOUNTS.map((d) => d.phone.replace(/[^0-9]/g, "").slice(-7));

export function getAdminPhones(): string[] {
  return (process.env.ADMIN_PHONES || "")
    .split(",")
    .map((s) => s.trim())
    .filter((p) => {
      if (!p) return false;
      // In production, prevent demo phone numbers (e.g. Fatima 0300 1234567) from gaining admin rights
      if (isProductionEnv()) {
        const last7 = p.replace(/[^0-9]/g, "").slice(-7);
        if (DEMO_PHONE_LAST7.includes(last7)) return false;
      }
      return true;
    });
}

export const adminPhones = getAdminPhones();

export type IdentityPolicy = "open" | "pending_ok" | "verified_only";

export const defaults = {
  identityPolicy: (env.DEFAULT_IDENTITY_POLICY || "pending_ok") as IdentityPolicy,
  matchRadiusKm: Number(env.DEFAULT_MATCH_RADIUS_KM || 6),
  jobExpiryDays: Number(env.DEFAULT_JOB_EXPIRY_DAYS || 7),
  minBidsTarget: Number(env.DEFAULT_MIN_BIDS_TARGET || 3),
  expandAfterHours: Number(env.DEFAULT_EXPAND_AFTER_HOURS || 2),
  expandUrgentMinutes: Number(env.DEFAULT_EXPAND_URGENT_MINUTES || 20),
  /** Commission in basis points (0 = 0% Phase 1 launch; 500 = 5%, 1000 = 10%). */
  commissionRateBps: Number(env.COMMISSION_RATE_BPS || 0),
};

export const storage = {
  driver: env.STORAGE_DRIVER || "local",
  localDir: env.STORAGE_LOCAL_DIR || "./storage-private",
  identityRetentionDays: Number(env.IDENTITY_RETENTION_DAYS || 30),
};

/**
 * Identity uploads are possible ONLY with the local private driver outside production,
 * because no production-grade private object store is implemented in this MVP.
 */
export function identityUploadEnabled(): boolean {
  const driver = process.env.STORAGE_DRIVER || storage.driver;
  if (driver === "supabase") return process.env.ENABLE_IDENTITY_UPLOAD === "true";
  return process.env.ENABLE_IDENTITY_UPLOAD === "true" && !isProductionEnv() && driver === "local";
}

export function photoUploadEnabled(): boolean {
  const driver = process.env.STORAGE_DRIVER || storage.driver;
  if (driver === "supabase") return true;
  if (driver !== "local") return false;
  return !isProductionEnv() || process.env.ALLOW_LOCAL_PHOTO_STORAGE_IN_PROD === "true";
}

export const cronSecret = env.CRON_SECRET || "";

export const reviewRevealDays = 7;
export const MAX_PHOTO_BYTES = 1_500_000; // 1.5 MB each, low-bandwidth friendly
export const MAX_PHOTOS_PER_JOB = 3;
export const MAX_WORKER_PHOTOS = 4;
