export const LAHORE_TIMEZONE = "Asia/Karachi";

export const LAHORE_BBOX = {
  minLat: 31.2,
  maxLat: 31.75,
  minLng: 74.1,
  maxLng: 74.65,
} as const;

/** Canonical search keywords keyed by live Postgres `service_categories.slug`. */
export const CATEGORY_KEYWORDS: Record<string, string> = {
  "beauty-salon": "home beauty salon mehndi bridal makeup facial waxing parlour ladies hair",
  "home-care": "home maid cleaning kaam wali bai househelp safai kitchen laundry cook sofa tank wash",
  "tailoring": "home clothes tailor darzi stitching suit shalwar kameez alterations ladies gents",
  "education": "home tutor tuition teacher qari quran o-level a-level matric fsc maths physics ielts study",
  "moving-delivery": "home shifting movers packers loader shehzore suzuki truck delivery furniture relocation",
  "events-catering": "home event catering daig dholki mehndi nikah food cook chef decoration photography sound",
  "appliances": "home ac split fridge cooling gas dispenser washing machine microwave ups inverter repair",
  "plumbing": "home plumber pipe leak tap geyser motor tank washroom bathroom sanitary water",
  "electrical": "home electrician bijli wiring breaker ups inverter fan switch socket solar",
  "carpentry": "home carpenter wood door lock cabinet kitchen wardrobe furniture polish",
  "painting": "home paint painter polish wall putty whitewash renovation ceiling decor",
  "home-repairs": "home handyman repair drilling curtains mount quick fix masonry general",
  "auto-mechanics": "home car wash detailing bike mechanic battery oil puncture tyre service",
  "digital-tech": "home wifi internet laptop computer cctv camera phone repair design it setup",
  "jobs-work": "home driver pick drop school office helper staff dispatch rider gig shift work",
  "other-services": "home helper errand mali gardener general chores labour local support custom",
};

/** Category-aware title examples so placeholders match the active category. */
export const CATEGORY_TITLE_PLACEHOLDERS: Record<string, string> = {
  "beauty-salon": "e.g. Bridal mehndi & party makeup at home",
  "home-care": "e.g. Full-house deep cleaning & kitchen safai",
  "tailoring": "e.g. Stitch 3 ladies lawn suits with lining",
  "education": "e.g. O-Level Maths & Physics home tutor",
  "moving-delivery": "e.g. 2-bedroom apartment shifting with Shehzore",
  "events-catering": "e.g. Dholki decor & 2 chicken biryani daigs",
  "appliances": "e.g. 1.5 ton split AC service & gas check",
  "plumbing": "e.g. Fix washroom mixer tap & geyser leak",
  "electrical": "e.g. Install UPS wiring & replace tripped breaker",
  "carpentry": "e.g. Repair bedroom door lock & wardrobe hinge",
  "painting": "e.g. Repaint drawing room walls with weather coat",
  "home-repairs": "e.g. Hang 4 curtain rods & mount 55-inch TV",
  "auto-mechanics": "e.g. Doorstep interior car wash & battery check",
  "digital-tech": "e.g. Fix Wi-Fi router & install 4 CCTV cameras",
  "jobs-work": "e.g. Part-time family driver for school pick & drop",
  "other-services": "e.g. Pick up parcel & local errand help in Gulberg",
};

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
