import { TIMEZONE } from "./config";

/** Amounts are integer whole PKR. */
export function pkr(n: number | null | undefined): string {
  if (n == null) return "—";
  return "Rs " + new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 }).format(n);
}

export function budgetText(min: number | null, max: number | null): string {
  if (min && max) return `${pkr(min)} – ${pkr(max)}`;
  if (min) return `from ${pkr(min)}`;
  if (max) return `up to ${pkr(max)}`;
  return "No budget stated";
}

export function dt(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: TIMEZONE,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(d));
}

export function dateOnly(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Intl.DateTimeFormat("en-PK", { timeZone: TIMEZONE, dateStyle: "medium" }).format(new Date(d));
}

/** Parses a <input type="datetime-local"> value as Asia/Karachi (UTC+5, no DST) → Date, rejecting impossible calendar dates. */
export function parseKarachiLocal(v: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v);
  if (!m) return null;
  const [, yStr, moStr, dStr, hStr, miStr] = m;
  const year = Number(yStr), month = Number(moStr), day = Number(dStr), hour = Number(hStr), minute = Number(miStr);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const d = new Date(`${v}:00+05:00`);
  if (isNaN(d.getTime())) return null;
  // Reconstruct UTC+5 wall-clock date to verify JS Date did not silently roll over (e.g. Feb 31 -> Mar 3)
  const pkt = new Date(d.getTime() + 5 * 3600_000);
  if (
    pkt.getUTCFullYear() !== year ||
    pkt.getUTCMonth() + 1 !== month ||
    pkt.getUTCDate() !== day ||
    pkt.getUTCHours() !== hour ||
    pkt.getUTCMinutes() !== minute
  ) {
    return null;
  }
  return d;
}

export function statusLabel(s: string): string {
  return s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}
