import { z } from "zod";
import { AppError } from "./state";
import { normalizeUnicodeDigits } from "./phone";

const clean = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim();
const text = (min: number, max: number, label: string) =>
  z
    .string({ required_error: `${label} is required.` })
    .transform(clean)
    .pipe(z.string().min(min, `${label} must be at least ${min} characters.`).max(max, `${label} must be at most ${max} characters.`));

const optionalInt = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((v) => (v === "" || v == null ? null : Number(v)))
  .pipe(z.number().int("Enter whole rupees.").positive().max(10_000_000).nullable());

/**
 * Detects Pakistani mobile numbers (with arbitrary separators or Urdu digits) and
 * long 7+ contiguous/hyphenated phone-like runs while avoiding false positives on
 * separate year + budget numbers (e.g. "2024 1500").
 */
export const looksLikePhone = (raw: string): boolean => {
  const s = normalizeUnicodeDigits(raw);
  // 1. Pakistani mobile / landline patterns (with spaces, dashes, dots, slashes, parens)
  if (/(?:\(?\+?92[\s\-./()]{0,3}|\(?0[\s\-./()]{0,3})3(?:[\s\-./()]{0,3}\d){9}/.test(s)) return true;
  if (/(?:\(?\+?92[\s\-./()]{0,3}|\(?0[\s\-./()]{0,3})42(?:[\s\-./()]{0,3}\d){7,8}/.test(s)) return true;
  // 2. Contiguous 7+ digits (e.g. 03001234567 or 1234567)
  if (/\d{7,}/.test(s)) return true;
  // 3. Explicit phone-separator grouped runs of 7+ digits (dash/dot/slash/parens, or 3+ space-separated groups like "0300 123 4567")
  if (/\d[\d\-./()]{6,}\d/.test(s) && s.replace(/\D/g, "").length >= 7) return true;
  if (/(?:\+?\d{1,4}[\s\-./()]{1,3}){2,}\d{1,7}/.test(s)) {
    const matches = s.match(/(?:\+?\d{1,4}[\s\-./()]{1,3}){2,}\d{1,7}/g) || [];
    if (matches.some((m) => m.replace(/\D/g, "").length >= 7)) return true;
  }
  return false;
};
const publicText = (min: number, max: number, label: string) =>
  text(min, max, label).refine((v) => !looksLikePhone(v), {
    message: `${label}: please don't include phone numbers here. Contact details are shared only with the worker you choose.`,
  });

// Lahore bounding box (generous). Pins outside are rejected, not silently accepted.
export const LAHORE_BBOX = { minLat: 31.2, maxLat: 31.75, minLng: 74.1, maxLng: 74.65 };

export const jobSchema = z
  .object({
    categoryId: z.coerce.number().int().positive("Choose a category."),
    areaId: z.coerce.number().int().positive("Choose your area."),
    title: publicText(5, 120, "Title"),
    description: publicText(20, 2000, "Description"),
    listingType: z.enum(["item_sale", "service_request", "service_offer", "job_opportunity"]).optional().default("service_request"),
    pricingModel: z.enum(["fixed", "negotiable", "budget_range", "quote_requested", "contact_for_price"]).optional().default("budget_range"),
    price: optionalInt,
    itemCondition: z.enum(["new", "like_new", "good", "fair", ""]).optional().default(""),
    budgetMin: optionalInt,
    budgetMax: optionalInt,
    asap: z.coerce.boolean().default(true),
    preferredAt: z.string().optional().default(""),
    addressText: z.string().transform(clean).pipe(z.string().max(300)).optional().default(""),
    landmark: z.string().transform(clean).pipe(z.string().max(120)).optional().default(""),
    contactNote: z.string().transform(clean).pipe(z.string().max(300)).optional().default(""),
    lat: z.string().optional().default(""),
    lng: z.string().optional().default(""),
    ack: z.string().optional().default("on"),
  })
  .superRefine((v, ctx) => {
    if (v.budgetMin && v.budgetMax && v.budgetMax < v.budgetMin)
      ctx.addIssue({ code: "custom", path: ["budgetMax"], message: "Maximum budget must be at least the minimum." });
    if (v.listingType === "service_request" && !v.asap && !v.preferredAt)
      ctx.addIssue({ code: "custom", path: ["preferredAt"], message: "Pick a preferred time or choose 'as soon as possible'." });
    if (v.lat || v.lng) {
      const la = Number(v.lat), ln = Number(v.lng);
      if (!isFinite(la) || !isFinite(ln) || la < LAHORE_BBOX.minLat || la > LAHORE_BBOX.maxLat || ln < LAHORE_BBOX.minLng || ln > LAHORE_BBOX.maxLng)
        ctx.addIssue({ code: "custom", path: ["lat"], message: "That location is outside Lahore. Clear the pin and use the address field." });
    }
  });

export const editJobSchema = z
  .object({
    title: publicText(5, 120, "Title"),
    description: publicText(20, 2000, "Description"),
    budgetMin: optionalInt,
    budgetMax: optionalInt,
  })
  .superRefine((v, ctx) => {
    if (v.budgetMin && v.budgetMax && v.budgetMax < v.budgetMin) {
      ctx.addIssue({ code: "custom", path: ["budgetMax"], message: "Maximum budget must be at least the minimum." });
    }
  });

export const bidSchema = z.object({
  amount: z.coerce.number({ invalid_type_error: "Enter your price in whole rupees." }).int("Enter whole rupees.").min(100, "Minimum bid is Rs 100.").max(10_000_000),
  timingText: text(3, 120, "Arrival / completion window"),
  message: text(5, 800, "Message"),
  inclusions: z.string().transform(clean).pipe(z.string().max(500)).optional().default(""),
  exclusions: z.string().transform(clean).pipe(z.string().max(500)).optional().default(""),
});

export const reviewSchema = z.object({
  stars: z.coerce.number().int().min(1, "Choose a star rating.").max(5),
  comment: z.string().transform(clean).pipe(z.string().max(1000)).optional().default(""),
});

export const reportSchema = z.object({
  targetType: z.enum(["user", "job", "bid", "review", "booking"]),
  targetId: z.string().trim().min(3, "Invalid target.").max(80, "Invalid target."),
  category: z.enum(["spam","no_show","harassment","suspected_fraud","unsafe_conduct","misleading_price","inappropriate_content","other"]),
  details: z.string().transform(clean).pipe(z.string().max(1500)).optional().default(""),
});

export const workerProfileSchema = z.object({
  displayName: text(2, 60, "Display name"),
  bio: z
    .string()
    .optional()
    .default("")
    .transform((s) => clean(s ?? ""))
    .pipe(z.string().max(800, "About you must be at most 800 characters.")),
  experienceYears: z.coerce.number().int().min(0).max(60),
  categoryIds: z.array(z.coerce.number().int().positive()).min(1, "Choose at least one service."),
  areaIds: z.array(z.coerce.number().int().positive()).min(1, "Choose at least one service area."),
  acceptingBids: z.coerce.boolean().default(true),
  pauseMode: z.enum(["active", "24h", "72h", "indefinite"]).optional(),
  hideAvatarPublicly: z.coerce.boolean().optional().default(false),
});

/** Convert a zod failure to a single friendly AppError. */
export function parseOrThrow<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw new AppError(r.error.issues.map((i) => i.message)[0]);
  return r.data;
}
