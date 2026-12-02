export const LAHORE_TIMEZONE = "Asia/Karachi";

export const LAHORE_BBOX = {
  minLat: 31.2,
  maxLat: 31.75,
  minLng: 74.1,
  maxLng: 74.65,
} as const;

export function categoryEmoji(slug: string): string {
  const s = (slug || "").toLowerCase();
  if (s.includes("beauty") || s.includes("salon") || s.includes("mehndi")) return "💄";
  if (s.includes("maid") || s.includes("care") || s.includes("clean")) return "🧹";
  if (s.includes("tailor") || s.includes("darzi") || s.includes("stitch")) return "🪡";
  if (s.includes("tutor") || s.includes("edu")) return "📚";
  if (s.includes("mov") || s.includes("shift") || s.includes("deliver")) return "🚚";
  if (s.includes("event") || s.includes("cater") || s.includes("photo")) return "🎉";
  if (s.includes("appliance") || s.includes("ac")) return "❄️";
  if (s.includes("plumb")) return "🚿";
  if (s.includes("electr")) return "⚡";
  if (s.includes("carpent") || s.includes("wood")) return "🪚";
  if (s.includes("paint") || s.includes("renov")) return "🎨";
  if (s.includes("repair") || s.includes("home")) return "🛠️";
  if (s.includes("auto") || s.includes("car") || s.includes("bike") || s.includes("mech")) return "🚗";
  if (s.includes("digital") || s.includes("tech") || s.includes("it")) return "💻";
  if (s.includes("job") || s.includes("hir") || s.includes("work")) return "💼";
  return "✨";
}

export function formatPkr(amount: number | null | undefined): string {
  if (amount == null || !isFinite(amount)) return "—";
  return `Rs ${Math.round(amount).toLocaleString("en-PK")}`;
}

export function formatBudget(min: number | null | undefined, max: number | null | undefined): string {
  if (min && max) return min === max ? formatPkr(min) : `${formatPkr(min)} – ${formatPkr(max)}`;
  if (min) return `From ${formatPkr(min)}`;
  if (max) return `Up to ${formatPkr(max)}`;
  return "Open for Quotes";
}

export function formatDistanceLabel(km: number | null | undefined, locale: "en" | "ur" = "en"): string | null {
  if (km == null) return null;
  if (km <= 2) return locale === "ur" ? "2 کلومیٹر کے اندر" : "Within 2 km";
  return locale === "ur" ? `تقریباً ${km} کلومیٹر دور` : `~${km} km away`;
}

export function formatKarachiDate(input: string | Date | null | undefined): string {
  if (!input) return "Flexible";
  const d = typeof input === "string" ? new Date(input) : input;
  if (isNaN(d.getTime())) return "Flexible";
  try {
    return new Intl.DateTimeFormat("en-PK", {
      timeZone: LAHORE_TIMEZONE,
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    }).format(d);
  } catch {
    return d.toLocaleDateString();
  }
}

export function statusLabelText(status: string, locale: "en" | "ur" = "en"): string {
  const en: Record<string, string> = {
    draft: "Draft",
    open: "Open for Quotes",
    awarded: "Hired",
    in_progress: "In Progress",
    completion_requested: "Completion Requested",
    completed: "Completed",
    cancelled: "Cancelled",
    expired: "Expired",
    disputed: "Disputed",
    active: "Active",
    accepted: "Accepted",
    rejected: "Not Selected",
    withdrawn: "Withdrawn",
  };
  const ur: Record<string, string> = {
    draft: "ڈرافٹ",
    open: "ریٹس کے لیے کھلا",
    awarded: "ہائر ہو گیا",
    in_progress: "کام جاری ہے",
    completion_requested: "تکمیل کی درخواست",
    completed: "مکمل",
    cancelled: "منسوخ",
    expired: "میعاد ختم",
    disputed: "زیر تنازع",
    active: "فعال",
    accepted: "قبول شدہ",
    rejected: "منتخب نہیں ہوا",
    withdrawn: "واپس لیا گیا",
  };
  return (locale === "ur" ? ur[status] : en[status]) || status.replace(/_/g, " ");
}
