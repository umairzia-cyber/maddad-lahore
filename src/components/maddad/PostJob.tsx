"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  IconCheck,
  IconLock,
  IconMapPin,
  IconShieldCheck,
  IconArrowLeft,
  IconArrowRight,
  IconBriefcase,
  IconClock,
} from "../icons";
import { createAndPublishJobAction } from "@/app/actions";
import { detectSmartCategory, DetectedCategoryResult } from "@/lib/smartCategory";
import { ImagePicker } from "@/components/ImagePicker";
import type { AppUser, AreaOption, CategoryOption } from "./types";
import { looksLikePhone, pkr } from "./shared";
import { useI18n } from "./I18nContext";

interface PostJobProps {
  user: AppUser | null;
  categories: CategoryOption[];
  areas: AreaOption[];
  initialCategory?: string | null;
  photoUploadsEnabled?: boolean;
  onNeedAuth: (suggestedPhone?: string) => void;
  onSuccess: (jobId: string) => void;
  onViewMarketplace: () => void;
}

const GUEST_DRAFT_KEY = "maddad_guest_draft_job_v2";
const POST_AFTER_AUTH_KEY = "maddad_post_after_auth";

type UrgencyMode = "asap" | "today" | "tomorrow" | "flexible" | "scheduled";

function nearestAreaId(areas: AreaOption[], lat: number, lng: number): string | null {
  let bestId: number | null = null;
  let bestDist = Infinity;
  for (const a of areas) {
    if (typeof a.lat !== "number" || typeof a.lng !== "number") continue;
    const d = (a.lat - lat) ** 2 + (a.lng - lng) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestId = a.id;
    }
  }
  return bestId != null ? String(bestId) : null;
}

function todayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function tomorrowDateString(): string {
  const d = new Date(Date.now() + 86400 * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function PostJobView({
  user,
  categories,
  areas,
  initialCategory,
  photoUploadsEnabled = false,
  onNeedAuth,
  onSuccess,
  onViewMarketplace,
}: PostJobProps) {
  const { locale } = useI18n();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Describe-First + Auto Category + Lahore Area
  const [listingType, setListingType] = useState<"service_request" | "service_offer" | "job_opportunity">("service_request");
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>(categories[0]?.id ? String(categories[0].id) : "9");
  const [userPickedCategory, setUserPickedCategory] = useState<boolean>(Boolean(initialCategory));
  const [autoDetected, setAutoDetected] = useState<DetectedCategoryResult | null>(null);
  const [areaId, setAreaId] = useState<string>(areas[0]?.id ? String(areas[0].id) : "1");
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [lat, setLat] = useState<string>("");
  const [lng, setLng] = useState<string>("");

  // Step 2: Timing (incl. Appointment Scheduling), Simplified 2-Mode Pricing & Photos
  const [urgency, setUrgency] = useState<UrgencyMode>("asap");
  const [userPickedUrgency, setUserPickedUrgency] = useState<boolean>(false);
  const [scheduleDate, setScheduleDate] = useState<string>(tomorrowDateString);
  const [scheduleTime, setScheduleTime] = useState<string>("14:00");
  const [femaleProviderOnly, setFemaleProviderOnly] = useState<boolean>(false);

  // Simplified pricing UI: "quotes" (default) vs "offer" (negotiable / fixed)
  const [pricingChoice, setPricingChoice] = useState<"quotes" | "offer">("quotes");
  const [offerNegotiable, setOfferNegotiable] = useState<boolean>(true);
  const [showOptionalBudget, setShowOptionalBudget] = useState<boolean>(false);
  const [price, setPrice] = useState<string>("");
  const [budgetMin, setBudgetMin] = useState<string>("");
  const [budgetMax, setBudgetMax] = useState<string>("");
  const photoFormRef = useRef<HTMLFormElement | null>(null);

  // Step 3: Privacy & Publish
  const [landmark, setLandmark] = useState<string>("");
  const [contactPhone, setContactPhone] = useState<string>(user?.phone || "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const isDraftHydrated = useRef(false);
  const autoPublishTriggered = useRef(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [isAutoPublishing, setIsAutoPublishing] = useState(false);

  const resolvePricingModel = (choice: "quotes" | "offer", negotiable: boolean, bMin: string, bMax: string) => {
    if (choice === "offer") return negotiable ? "negotiable" : "fixed";
    if (bMin.trim() || bMax.trim()) return "budget_range";
    return "quote_requested";
  };

  const submitListing = useCallback(
    async (payload: {
      title: string;
      description: string;
      categoryId: string;
      areaId: string;
      landmark: string;
      listingType: string;
      pricingChoice: "quotes" | "offer";
      offerNegotiable: boolean;
      urgency: UrgencyMode;
      scheduleDate: string;
      scheduleTime: string;
      price: string;
      budgetMin: string;
      budgetMax: string;
      femaleProviderOnly: boolean;
      lat: string;
      lng: string;
    }) => {
      setSubmitting(true);
      setServerError(null);

      const resolvedPricingModel = resolvePricingModel(
        payload.pricingChoice,
        payload.offerNegotiable,
        payload.budgetMin,
        payload.budgetMax,
      );

      const fd = photoFormRef.current ? new FormData(photoFormRef.current) : new FormData();
      fd.set("title", payload.title.trim());
      fd.set("description", payload.description.trim());
      fd.set("categoryId", payload.categoryId);
      fd.set("areaId", payload.areaId);
      fd.set("landmark", payload.landmark.trim());
      fd.set("addressText", payload.landmark.trim() ? `Near ${payload.landmark.trim()}` : "Lahore Neighborhood");
      fd.set("listingType", payload.listingType);
      fd.set("pricingModel", resolvedPricingModel);

      const isAsap = payload.urgency === "asap" || payload.urgency === "flexible";
      fd.set("asap", isAsap ? "true" : "false");
      if (payload.lat && payload.lng) {
        fd.set("lat", payload.lat);
        fd.set("lng", payload.lng);
      }
      if (payload.urgency === "today") {
        fd.set("preferredAt", new Date(Date.now() + 4 * 3600 * 1000).toISOString());
      } else if (payload.urgency === "tomorrow") {
        fd.set("preferredAt", new Date(Date.now() + 24 * 3600 * 1000).toISOString());
      } else if (payload.urgency === "scheduled" && payload.scheduleDate) {
        const hhmm = payload.scheduleTime && /^\d{2}:\d{2}$/.test(payload.scheduleTime) ? payload.scheduleTime : "14:00";
        fd.set("preferredAt", `${payload.scheduleDate}T${hhmm}`);
      }

      if (payload.pricingChoice === "offer" && payload.price) {
        fd.set("price", payload.price);
        fd.set("budgetMin", payload.price);
        fd.set("budgetMax", payload.price);
      } else {
        if (payload.budgetMin) fd.set("budgetMin", payload.budgetMin);
        if (payload.budgetMax) fd.set("budgetMax", payload.budgetMax);
      }

      const catName = categories.find((c) => String(c.id) === payload.categoryId)?.name || "Services";
      fd.set("categoryName", catName);

      if (payload.femaleProviderOnly) {
        const currentDesc = String(fd.get("description") || "");
        if (!currentDesc.includes("خاتون کاریگر") && !currentDesc.includes("Female Provider")) {
          fd.set("description", `[Female Provider Requested / خاتون کاریگر] ${currentDesc}`);
        }
      }

      try {
        const res = await createAndPublishJobAction(null, fd);
        if (res?.error) {
          setServerError(res.error);
          if (typeof window !== "undefined") sessionStorage.removeItem(POST_AFTER_AUTH_KEY);
        } else {
          if (typeof window !== "undefined") {
            sessionStorage.removeItem(GUEST_DRAFT_KEY);
            sessionStorage.removeItem(POST_AFTER_AUTH_KEY);
          }
          onSuccess(res?.jobId || "created");
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Failed to publish request. Please check required fields.";
        setServerError(msg);
        if (typeof window !== "undefined") sessionStorage.removeItem(POST_AFTER_AUTH_KEY);
      } finally {
        setSubmitting(false);
      }
    },
    [categories, onSuccess],
  );

  // Restore saved draft & auto-publish if returning from OTP verification
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = sessionStorage.getItem(GUEST_DRAFT_KEY);
      const shouldAutoPost = sessionStorage.getItem(POST_AFTER_AUTH_KEY) === "true";

      if (raw) {
        const d = JSON.parse(raw);
        if (d && (d.title || d.description || d.landmark)) {
          if (d.listingType) setListingType(d.listingType);
          if (d.categoryId) {
            setCategoryId(d.categoryId);
            setUserPickedCategory(true);
          }
          if (d.areaId) setAreaId(d.areaId);
          if (d.urgency) {
            setUrgency(d.urgency);
            setUserPickedUrgency(true);
          }
          if (d.scheduleDate) setScheduleDate(d.scheduleDate);
          if (d.scheduleTime) setScheduleTime(d.scheduleTime);
          if (d.title) setTitle(d.title);
          if (d.description) setDescription(d.description);
          if (typeof d.femaleProviderOnly === "boolean") setFemaleProviderOnly(d.femaleProviderOnly);
          if (d.pricingChoice === "quotes" || d.pricingChoice === "offer") setPricingChoice(d.pricingChoice);
          if (typeof d.offerNegotiable === "boolean") setOfferNegotiable(d.offerNegotiable);
          if (d.price) setPrice(d.price);
          if (d.budgetMin) {
            setBudgetMin(d.budgetMin);
            setShowOptionalBudget(true);
          }
          if (d.budgetMax) {
            setBudgetMax(d.budgetMax);
            setShowOptionalBudget(true);
          }
          if (d.landmark) setLandmark(d.landmark);
          if (d.lat) setLat(d.lat);
          if (d.lng) setLng(d.lng);
          if (d.contactPhone) setContactPhone((prev) => prev || d.contactPhone);
          if (d.step && [1, 2, 3].includes(d.step)) setStep(d.step);
          setDraftRestored(true);

          if (user && user.id !== "guest" && shouldAutoPost && !autoPublishTriggered.current) {
            autoPublishTriggered.current = true;
            setIsAutoPublishing(true);
            sessionStorage.removeItem(POST_AFTER_AUTH_KEY);
            submitListing({
              title: d.title || "",
              description: d.description || "",
              categoryId: d.categoryId || String(categories[0]?.id ?? 9),
              areaId: d.areaId || String(areas[0]?.id ?? 1),
              landmark: d.landmark || "",
              listingType: d.listingType || "service_request",
              pricingChoice: d.pricingChoice === "offer" ? "offer" : "quotes",
              offerNegotiable: d.offerNegotiable !== false,
              urgency: d.urgency || "asap",
              scheduleDate: d.scheduleDate || tomorrowDateString(),
              scheduleTime: d.scheduleTime || "14:00",
              price: d.price || "",
              budgetMin: d.budgetMin || "",
              budgetMax: d.budgetMax || "",
              femaleProviderOnly: Boolean(d.femaleProviderOnly),
              lat: d.lat || "",
              lng: d.lng || "",
            }).finally(() => setIsAutoPublishing(false));
          }
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      isDraftHydrated.current = true;
    }
  }, [user, areas, categories, submitListing]);

  useEffect(() => {
    if (user?.phone) {
      setContactPhone((prev) => (!prev || prev === "0300 0000000" ? user.phone : prev));
    }
  }, [user]);

  useEffect(() => {
    if (typeof window === "undefined" || !isDraftHydrated.current) return;
    if (!title && !description && !landmark) return;
    try {
      sessionStorage.setItem(
        GUEST_DRAFT_KEY,
        JSON.stringify({
          step,
          listingType,
          categoryId,
          areaId,
          urgency,
          scheduleDate,
          scheduleTime,
          title,
          description,
          femaleProviderOnly,
          pricingChoice,
          offerNegotiable,
          price,
          budgetMin,
          budgetMax,
          landmark,
          lat,
          lng,
          contactPhone,
          updatedAt: Date.now(),
        }),
      );
    } catch {
      // ignore quota errors
    }
  }, [
    step,
    listingType,
    categoryId,
    areaId,
    urgency,
    scheduleDate,
    scheduleTime,
    title,
    description,
    femaleProviderOnly,
    pricingChoice,
    offerNegotiable,
    price,
    budgetMin,
    budgetMax,
    landmark,
    lat,
    lng,
    contactPhone,
  ]);

  useEffect(() => {
    if (!initialCategory) return;
    const match = categories.find((c) => c.slug.toLowerCase().includes(initialCategory.toLowerCase()));
    if (match) {
      setCategoryId(String(match.id));
      setUserPickedCategory(true);
    }
  }, [initialCategory, categories]);

  // Describe-first live inference: category, urgency, and female-provider suggestion
  useEffect(() => {
    const combined = `${title} ${description}`.trim();
    if (combined.length >= 3) {
      const res = detectSmartCategory(combined);
      setAutoDetected(res);
      if (res) {
        if (!userPickedCategory) {
          const exists = categories.some((c) => c.id === res.categoryId);
          if (exists) setCategoryId(String(res.categoryId));
        }
        if (res.femaleProviderSuggested) setFemaleProviderOnly(true);
        if (res.suggestedUrgency && !userPickedUrgency) {
          setUrgency(res.suggestedUrgency);
        }
      }
    } else {
      setAutoDetected(null);
    }
  }, [title, description, userPickedCategory, userPickedUrgency, categories]);

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus(locale === "ur" ? "مقام کی سہولت دستیاب نہیں۔" : "Location is not available on this device.");
      return;
    }
    setGpsStatus(locale === "ur" ? "مقام معلوم کیا جا رہا ہے..." : "Locating nearest Lahore area…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const la = pos.coords.latitude;
        const ln = pos.coords.longitude;
        if (la < 31.2 || la > 31.75 || ln < 74.1 || ln > 74.65) {
          setGpsStatus(locale === "ur" ? "یہ مقام لاہور سے باہر لگتا ہے۔" : "Your GPS pin appears outside Lahore. Please pick an area manually.");
          return;
        }
        setLat(la.toFixed(6));
        setLng(ln.toFixed(6));
        const near = nearestAreaId(areas, la, ln);
        if (near) setAreaId(near);
        const areaName = areas.find((a) => String(a.id) === near)?.name;
        setGpsStatus(
          locale === "ur"
            ? `قریبی علاقہ منتخب ہو گیا: ${areaName || "لاہور"} (صرف فاصلے کے لیے، خفیہ)`
            : `Matched nearest area: ${areaName || "Lahore"} (private pin used for distance matching only)`,
        );
      },
      () => {
        setGpsStatus(locale === "ur" ? "مقام کی اجازت نہیں ملی — علاقہ فہرست سے چنیں۔" : "Location permission declined — select your area from the list.");
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  const handleClearDraft = () => {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(GUEST_DRAFT_KEY);
      sessionStorage.removeItem(POST_AFTER_AUTH_KEY);
    }
    setDraftRestored(false);
    setStep(1);
    setTitle("");
    setDescription("");
    setLandmark("");
    setPrice("");
    setBudgetMin("");
    setBudgetMax("");
    setUrgency("asap");
    setUserPickedCategory(false);
    setUserPickedUrgency(false);
    setScheduleDate(tomorrowDateString());
    setScheduleTime("14:00");
    setPricingChoice("quotes");
    setOfferNegotiable(true);
    setShowOptionalBudget(false);
    setListingType("service_request");
    setFemaleProviderOnly(false);
    setLat("");
    setLng("");
    setGpsStatus(null);
    setAutoDetected(null);
    setErrors({});
  };

  const validateStep1 = () => {
    const errs: Record<string, string> = {};
    const tClean = title.trim();
    const dClean = description.trim();
    if (tClean.length < 5) {
      errs.title = locale === "ur" ? "عنوان کم از کم 5 حروف کا ہونا چاہیے۔" : "Title must be at least 5 characters.";
    } else if (looksLikePhone(tClean)) {
      errs.title = locale === "ur" ? "عنوان میں فون نمبر مت لکھیں۔" : "Do not include phone numbers in the public title.";
    }
    if (dClean.length < 20) {
      errs.description = locale === "ur" ? "تفصیل کم از کم 20 حروف کی ہونی چاہیے۔" : "Description must be at least 20 characters.";
    } else if (looksLikePhone(dClean)) {
      errs.description =
        locale === "ur"
          ? "تفصیل میں فون نمبر مت لکھیں — یہ صرف بکنگ کے بعد ظاہر ہوگا۔"
          : "Do not include phone numbers in the public description — contact unlocks only when you hire.";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep2 = () => {
    const errs: Record<string, string> = {};
    if (urgency === "scheduled") {
      if (!scheduleDate) {
        errs.schedule = locale === "ur" ? "براہ کرم تاریخ منتخب کریں۔" : "Please pick an appointment date.";
      } else {
        const dt = new Date(`${scheduleDate}T${scheduleTime || "14:00"}:00+05:00`);
        if (isNaN(dt.getTime()) || dt.getTime() < Date.now() - 1800_000) {
          errs.schedule = locale === "ur" ? "منتخب وقت مستقبل کا ہونا چاہیے۔" : "Scheduled appointment must be in the future.";
        }
      }
    }
    if (pricingChoice === "offer") {
      const p = Number(price);
      if (!p || p < 100) errs.price = locale === "ur" ? "کم از کم 100 روپے درج کریں۔" : "Enter a valid amount (minimum Rs 100).";
    } else {
      const lo = Number(budgetMin);
      const hi = Number(budgetMax);
      if (lo && hi && lo > hi) errs.price = locale === "ur" ? "کم از کم بجٹ زیادہ سے زیادہ سے کم ہونا چاہیے۔" : "Minimum budget cannot exceed maximum budget.";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleFinalPublish = async () => {
    const errs: Record<string, string> = {};
    if (!contactPhone.trim() || contactPhone.trim().length < 10) {
      errs.phone = locale === "ur" ? "درست پاکستانی موبائل نمبر درج کریں۔" : "Enter a valid Pakistani mobile number.";
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    if (!user) {
      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem(
            GUEST_DRAFT_KEY,
            JSON.stringify({
              step: 3,
              listingType,
              categoryId,
              areaId,
              urgency,
              scheduleDate,
              scheduleTime,
              title,
              description,
              femaleProviderOnly,
              pricingChoice,
              offerNegotiable,
              price,
              budgetMin,
              budgetMax,
              landmark,
              lat,
              lng,
              contactPhone,
              updatedAt: Date.now(),
            }),
          );
          sessionStorage.setItem(POST_AFTER_AUTH_KEY, "true");
        } catch {
          // ignore
        }
      }
      onNeedAuth(contactPhone.trim());
      return;
    }

    await submitListing({
      title,
      description,
      categoryId,
      areaId,
      landmark,
      listingType,
      pricingChoice,
      offerNegotiable,
      urgency,
      scheduleDate,
      scheduleTime,
      price,
      budgetMin,
      budgetMax,
      femaleProviderOnly,
      lat,
      lng,
    });
  };

  const selectedCat = categories.find((c) => String(c.id) === categoryId);
  const selectedArea = areas.find((a) => String(a.id) === areaId);

  const timingSummary =
    urgency === "asap"
      ? locale === "ur" ? "فوری / ہنگامی" : "Urgent / ASAP"
      : urgency === "today"
      ? locale === "ur" ? "آج ہی" : "Today"
      : urgency === "tomorrow"
      ? locale === "ur" ? "کل" : "Tomorrow"
      : urgency === "scheduled"
      ? `${scheduleDate} · ${scheduleTime}`
      : locale === "ur" ? "مناسب وقت" : "Flexible";

  return (
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <div className="card">
        {isAutoPublishing && (
          <div className="msg msg-ok">
            <IconShieldCheck size={20} aria-hidden="true" />
            <div>
              <strong>{locale === "ur" ? "موبائل تصدیق ہو گئی! آپ کی درخواست شائع کی جا رہی ہے..." : "Phone verified! Publishing your request live…"}</strong>
              <p className="hint" style={{ marginTop: 2 }}>
                {locale === "ur" ? "قریبی سروس فراہم کنندگان کو اطلاع بھیجی جا رہی ہے۔" : "Alerting nearby Lahore providers right now."}
              </p>
            </div>
          </div>
        )}

        {draftRestored && !isAutoPublishing && (
          <div className="notice notice-info" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
            <div className="row" style={{ gap: 8 }}>
              <IconShieldCheck size={18} aria-hidden="true" />
              <span>{locale === "ur" ? "آپ کا محفوظ ڈرافٹ بحال ہو گیا ہے۔" : "Your saved draft was restored."}</span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleClearDraft}>
              {locale === "ur" ? "ڈرافٹ صاف کریں" : "Clear draft"}
            </button>
          </div>
        )}

        {/* 3-Step Progress Bar */}
        <div>
          <div className="row-between" style={{ marginBottom: 10 }}>
            <span className="hero-eyebrow" style={{ margin: 0 }}>
              {locale === "ur"
                ? `مرحلہ ${step} از 3 · ${step === 1 ? "تفصیل اور علاقہ" : step === 2 ? "وقت، قیمت اور تصاویر" : "رازداری اور اشاعت"}`
                : `Step ${step} of 3 · ${step === 1 ? "Describe & Area" : step === 2 ? "Schedule, Price & Photos" : "Privacy & Publish"}`}
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onViewMarketplace}>
              {locale === "ur" ? "منسوخ" : "Cancel"}
            </button>
          </div>
          <div style={{ height: 6, width: "100%", background: "var(--ink-1)", borderRadius: 99, overflow: "hidden" }}>
            <div
              style={{
                height: "100%",
                width: `${(step / 3) * 100}%`,
                background: "var(--emerald-700)",
                transition: "width 0.22s ease",
              }}
            />
          </div>
        </div>

        {/* STEP 1: DESCRIBE-FIRST (SMART AUTO-CATEGORY) + AREA */}
        {step === 1 && (
          <div className="stack">
            <div>
              <h1 style={{ marginBottom: 4 }}>
                {locale === "ur" ? "آپ کو لاہور میں کیا مدد چاہیے؟" : "Tell us what you need in Lahore"}
              </h1>
              <p className="meta">
                {locale === "ur"
                  ? "اپنے الفاظ میں لکھیں (اردو یا انگلش) — کیٹیگری خودکار منتخب ہو جائے گی اور 6 کلومیٹر کے قریبی افراد کو اطلاع ملے گی۔"
                  : "Describe it in your own words (English, Urdu, or Roman Urdu) — we auto-match the right category and alert nearby providers within 6 km."}
              </p>
            </div>

            <div className="field">
              <span className="label">{locale === "ur" ? "پوسٹ کی قسم" : "Listing type"}</span>
              <div className="chips">
                {[
                  { id: "service_request", labelEn: "Need Help / Hire", labelUr: "سروس / مدد چاہیے", icon: <IconCheck size={15} /> },
                  { id: "service_offer", labelEn: "Offer a Service", labelUr: "سروس پیش کریں", icon: <IconShieldCheck size={15} /> },
                  { id: "job_opportunity", labelEn: "Hiring Staff / Gig", labelUr: "ملازمت / گگ", icon: <IconBriefcase size={15} /> },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="chip"
                    aria-pressed={listingType === opt.id}
                    onClick={() => setListingType(opt.id as typeof listingType)}
                  >
                    {opt.icon}
                    <span>{locale === "ur" ? opt.labelUr : opt.labelEn}</span>
                  </button>
                ))}
              </div>
              {listingType === "service_offer" && (
                <p className="hint" style={{ marginTop: 4 }}>
                  {locale === "ur"
                    ? "سروس آفرز براہ راست کسٹمرز کے لیے شائع ہوتی ہیں (اس پر بولی نہیں لگتی، لوگ آپ کو براہ راست میسج کرتے ہیں)۔"
                    : "Service offers appear in Lahore's directory for customers to message you directly (no provider bidding)."}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor="post-title">
                {listingType === "service_offer"
                  ? locale === "ur" ? "آپ کون سی سروس فراہم کرتے ہیں؟" : "What service are you offering?"
                  : locale === "ur" ? "آپ کو کیا کام کروانا ہے؟ (مختصر عنوان)" : "What do you need done? (Short headline)"}
              </label>
              <input
                id="post-title"
                type="text"
                dir="auto"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "err-title" : undefined}
                placeholder={
                  locale === "ur"
                    ? "مثلاً: ڈی ایچ اے میں مہندی آرٹسٹ، لیڈیز درزی 3 سوٹ، O-Level ٹیوٹر، گھر شفٹنگ یا اے سی سروس"
                    : "e.g. Bridal mehndi artist in DHA, ladies darzi for 3 suits, O-Level tutor, or shifting"
                }
              />
              <div className="row-between">
                {errors.title ? <span id="err-title" className="field-error">{errors.title}</span> : <span />}
                <span className="field-counter">{title.length}/120</span>
              </div>
            </div>

            <div className="field">
              <label htmlFor="post-desc">{locale === "ur" ? "مکمل تفصیل" : "Details & requirements"}</label>
              <textarea
                id="post-desc"
                dir="auto"
                rows={4}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? "err-desc" : undefined}
                placeholder={
                  locale === "ur"
                    ? "واضح تفصیل لکھیں: کام کی نوعیت، تعداد یا کوئی خاص ترجیح۔ فون نمبر یا مکان نمبر یہاں مت لکھیں۔"
                    : "Share clear details: what you need, quantity, preferences, etc. Keep phone numbers and house numbers private."
                }
              />
              <div className="row-between">
                {errors.description ? (
                  <span id="err-desc" className="field-error">{errors.description}</span>
                ) : (
                  <span className="hint">{locale === "ur" ? "کم از کم 20 حروف" : "Minimum 20 characters · No phone numbers"}</span>
                )}
                <span className="field-counter">{description.length}/2000</span>
              </div>
            </div>

            {/* Smart Auto-Matched Category Box with 1-tap override */}
            <div className="field">
              <div className="row-between" style={{ gap: 8, flexWrap: "wrap" }}>
                <label htmlFor="post-category">{locale === "ur" ? "کیٹیگری" : "Category"}</label>
                {autoDetected && (
                  <span className="badge badge-ok">
                    <IconCheck size={12} aria-hidden="true" />
                    <span>
                      {String(autoDetected.categoryId) === categoryId
                        ? locale === "ur" ? "خودکار منتخب" : "Auto-matched"
                        : locale === "ur" ? `تجویز: ${autoDetected.categoryNameUr || autoDetected.categoryName}` : `Suggested: ${autoDetected.categoryName}`}
                    </span>
                  </span>
                )}
              </div>
              <select
                id="post-category"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setUserPickedCategory(true);
                }}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {locale === "ur" && c.name_ur ? `${c.name_ur} (${c.name})` : `${c.name}${c.name_ur ? ` — ${c.name_ur}` : ""}`}
                  </option>
                ))}
              </select>
              {autoDetected && String(autoDetected.categoryId) !== categoryId && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ width: "fit-content", marginTop: 4 }}
                  onClick={() => {
                    setCategoryId(String(autoDetected.categoryId));
                    setUserPickedCategory(false);
                  }}
                >
                  {locale === "ur"
                    ? `سمارٹ تجویز منتخب کریں: ${autoDetected.categoryNameUr || autoDetected.categoryName}`
                    : `Use suggested category: ${autoDetected.categoryName}`}
                </button>
              )}
              {selectedCat?.typical_min_pkr && selectedCat?.typical_max_pkr && (
                <div className="benchmark-pill" style={{ marginTop: 4, width: "fit-content" }}>
                  <span>
                    {locale === "ur"
                      ? `لاہور میں عام ریٹ: ${pkr(selectedCat.typical_min_pkr)} – ${pkr(selectedCat.typical_max_pkr)}`
                      : `Typical Lahore rate: ${pkr(selectedCat.typical_min_pkr)} – ${pkr(selectedCat.typical_max_pkr)} (guide only)`}
                  </span>
                </div>
              )}
            </div>

            <div className="field">
              <div className="row-between">
                <label htmlFor="post-area">{locale === "ur" ? "لاہور کا علاقہ / محلہ" : "Lahore neighbourhood"}</label>
                <button type="button" className="btn btn-ghost btn-sm" onClick={handleUseLocation}>
                  <IconMapPin size={14} aria-hidden="true" />
                  <span>{locale === "ur" ? "قریبی علاقہ خودکار چنیں" : "Use my location"}</span>
                </button>
              </div>
              <select id="post-area" value={areaId} onChange={(e) => setAreaId(e.target.value)}>
                {areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {locale === "ur" && a.name_ur ? `${a.name_ur} (${a.name})` : a.name}
                  </option>
                ))}
              </select>
              {gpsStatus && <p className="hint">{gpsStatus}</p>}
            </div>

            <div className="row" style={{ justifyContent: "flex-end", marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  if (validateStep1()) setStep(2);
                }}
              >
                <span>{locale === "ur" ? "وقت اور قیمت منتخب کریں" : "Continue to Timing & Pricing"}</span>
                <IconArrowRight size={16} className="rtl-flip" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: SCHEDULE / APPOINTMENT, SIMPLIFIED 2-MODE PRICING & PHOTOS */}
        <form ref={photoFormRef} style={{ display: step === 2 ? "flex" : "none", flexDirection: "column", gap: 18 }}>
          <div>
            <h2 style={{ marginTop: 0 }}>
              {locale === "ur" ? "وقت، قیمت اور تصاویر" : "Schedule, pricing & optional photos"}
            </h2>
            <p className="meta">
              {locale === "ur"
                ? "فوری مدد، آج/کل، یا مخصوص تاریخ اور وقت منتخب کریں۔"
                : "Need someone right away or want to book a specific date & time? Choose below."}
            </p>
          </div>

          <div className="field">
            <span className="label">{locale === "ur" ? "کام کب کروانا ہے؟" : "When do you need help?"}</span>
            <div className="quick-chips">
              {[
                { id: "asap", en: "Urgent / ASAP", ur: "فوری / ہنگامی" },
                { id: "today", en: "Today", ur: "آج ہی" },
                { id: "tomorrow", en: "Tomorrow", ur: "کل" },
                { id: "scheduled", en: "Schedule Date & Time", ur: "تاریخ اور وقت طے کریں" },
                { id: "flexible", en: "Flexible", ur: "مناسب وقت" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`problem-chip-btn ${urgency === t.id ? "active" : ""}`}
                  onClick={() => {
                    setUrgency(t.id as UrgencyMode);
                    setUserPickedUrgency(true);
                  }}
                >
                  {locale === "ur" ? t.ur : t.en}
                </button>
              ))}
            </div>
          </div>

          {urgency === "scheduled" && (
            <div className="card-subtle" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="row" style={{ gap: 6 }}>
                <IconClock size={16} aria-hidden="true" />
                <strong>{locale === "ur" ? "ملاقات / سروس کی تاریخ اور وقت" : "Pick your appointment date & time"}</strong>
              </div>
              <div className="grid grid-2">
                <div className="field">
                  <label htmlFor="post-sched-date">{locale === "ur" ? "تاریخ" : "Date"}</label>
                  <input
                    id="post-sched-date"
                    type="date"
                    min={todayDateString()}
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="post-sched-time">{locale === "ur" ? "مخصوص وقت" : "Exact time"}</label>
                  <input
                    id="post-sched-time"
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                  />
                </div>
              </div>
              <div className="quick-chips">
                {[
                  { time: "10:00", en: "Morning (10:00 AM)", ur: "صبح (10 بجے)" },
                  { time: "14:00", en: "Afternoon (2:00 PM)", ur: "دوپہر (2 بجے)" },
                  { time: "18:00", en: "Evening (6:00 PM)", ur: "شام (6 بجے)" },
                ].map((slot) => (
                  <button
                    key={slot.time}
                    type="button"
                    className={`problem-chip-btn ${scheduleTime === slot.time ? "active" : ""}`}
                    onClick={() => setScheduleTime(slot.time)}
                  >
                    {locale === "ur" ? slot.ur : slot.en}
                  </button>
                ))}
              </div>
              {errors.schedule && <span className="field-error">{errors.schedule}</span>}
            </div>
          )}

          {(["7", "9", "10", "11"].includes(categoryId) || autoDetected?.femaleProviderSuggested || femaleProviderOnly) && (
            <label className="check" style={{ padding: 12, borderRadius: "var(--r-sm)", background: "var(--graphite-1)", border: "1px solid var(--line)" }}>
              <input
                type="checkbox"
                checked={femaleProviderOnly}
                onChange={(e) => setFemaleProviderOnly(e.target.checked)}
              />
              <span>
                <strong>{locale === "ur" ? "صرف خاتون پروفیشنل کی ترجیح" : "Prefer a female provider"}</strong>
                <span className="hint" style={{ display: "block" }}>
                  {locale === "ur"
                    ? "آپ کی درخواست پر خاتون سروس فراہم کنندہ کی ترجیح واضح طور پر درج ہوگی۔"
                    : "Highlights that you prefer a female provider (ideal for salon, mehndi, tailoring, maids, or tuition)."}
                </span>
              </span>
            </label>
          )}

          {/* Simplified 2-Choice Pricing */}
          <div className="field">
            <span className="label">{locale === "ur" ? "قیمت کا طریقہ" : "How would you like pricing?"}</span>
            <div className="grid grid-2" style={{ gap: 10 }}>
              <button
                type="button"
                className={`card-subtle ${pricingChoice === "quotes" ? "" : ""}`}
                style={{
                  textAlign: "start",
                  cursor: "pointer",
                  border: pricingChoice === "quotes" ? "2px solid var(--emerald-700)" : "1px solid var(--line)",
                  background: pricingChoice === "quotes" ? "var(--emerald-soft)" : "var(--surface)",
                }}
                onClick={() => setPricingChoice("quotes")}
              >
                <strong style={{ display: "block" }}>
                  {locale === "ur" ? "1. ریٹس منگوائیں (بہترین)" : "1. Get Quotes (Recommended)"}
                </strong>
                <span className="hint" style={{ display: "block", marginTop: 4 }}>
                  {locale === "ur"
                    ? "قریبی افراد اپنے ریٹ بھیجیں گے — آپ موازنہ کر کے بہترین چنیں۔"
                    : "Nearby providers send private quotes — compare and pick the best offer."}
                </span>
              </button>

              <button
                type="button"
                className="card-subtle"
                style={{
                  textAlign: "start",
                  cursor: "pointer",
                  border: pricingChoice === "offer" ? "2px solid var(--emerald-700)" : "1px solid var(--line)",
                  background: pricingChoice === "offer" ? "var(--emerald-soft)" : "var(--surface)",
                }}
                onClick={() => setPricingChoice("offer")}
              >
                <strong style={{ display: "block" }}>
                  {locale === "ur" ? "2. اپنی قیمت تجویز کریں" : "2. Offer a Price"}
                </strong>
                <span className="hint" style={{ display: "block", marginTop: 4 }}>
                  {locale === "ur"
                    ? "اپنی متوقع رقم لکھیں (مقررہ یا بات چیت کے قابل)۔"
                    : "State what you're ready to pay (fixed or negotiable)."}
                </span>
              </button>
            </div>
          </div>

          {pricingChoice === "quotes" && (
            <div className="stack-sm">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ width: "fit-content" }}
                onClick={() => setShowOptionalBudget((v) => !v)}
              >
                {showOptionalBudget
                  ? locale === "ur" ? "اندازاً بجٹ چھپائیں" : "Hide optional budget range"
                  : locale === "ur" ? "+ اندازاً بجٹ شامل کریں (اختیاری)" : "+ Add an optional rough budget (helps providers quote accurately)"}
              </button>
              {showOptionalBudget && (
                <div className="grid grid-2">
                  <div className="field">
                    <label htmlFor="post-bmin">{locale === "ur" ? "کم از کم (روپے)" : "From (PKR)"}</label>
                    <input
                      id="post-bmin"
                      type="number"
                      inputMode="numeric"
                      min={100}
                      step={50}
                      placeholder={String(selectedCat?.typical_min_pkr || 1500)}
                      value={budgetMin}
                      onChange={(e) => setBudgetMin(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="post-bmax">{locale === "ur" ? "زیادہ سے زیادہ (روپے)" : "To (PKR)"}</label>
                    <input
                      id="post-bmax"
                      type="number"
                      inputMode="numeric"
                      min={100}
                      step={50}
                      placeholder={String(selectedCat?.typical_max_pkr || 4000)}
                      value={budgetMax}
                      onChange={(e) => setBudgetMax(e.target.value)}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {pricingChoice === "offer" && (
            <div className="stack-sm">
              <div className="field">
                <label htmlFor="post-price">{locale === "ur" ? "رقم (روپے)" : "Your offered amount (PKR)"}</label>
                <input
                  id="post-price"
                  type="number"
                  inputMode="numeric"
                  min={100}
                  step={50}
                  placeholder={String(selectedCat?.typical_min_pkr || 2000)}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>
              <div className="chips">
                <button
                  type="button"
                  className="chip"
                  aria-pressed={offerNegotiable}
                  onClick={() => setOfferNegotiable(true)}
                >
                  {locale === "ur" ? "بات چیت کے قابل (Negotiable)" : "Negotiable"}
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={!offerNegotiable}
                  onClick={() => setOfferNegotiable(false)}
                >
                  {locale === "ur" ? "مقررہ رقم (Fixed)" : "Fixed price"}
                </button>
              </div>
            </div>
          )}

          {errors.price && <span className="field-error">{errors.price}</span>}

          {photoUploadsEnabled && (
            <ImagePicker
              name="photos"
              max={3}
              label={locale === "ur" ? "تصاویر یا حوالہ جات (اختیاری، زیادہ سے زیادہ 3)" : "Photos or reference images (optional, up to 3)"}
            />
          )}

          <div className="row-between" style={{ marginTop: 6 }}>
            <button type="button" className="btn" onClick={() => setStep(1)}>
              <IconArrowLeft size={16} className="rtl-flip" aria-hidden="true" />
              <span>{locale === "ur" ? "پیچھے" : "Back"}</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (validateStep2()) setStep(3);
              }}
            >
              <span>{locale === "ur" ? "جائزہ اور اشاعت" : "Review & Publish"}</span>
              <IconArrowRight size={16} className="rtl-flip" aria-hidden="true" />
            </button>
          </div>
        </form>

        {/* STEP 3: PRIVACY SUMMARY & PUBLISH */}
        {step === 3 && (
          <div className="stack">
            <div>
              <h2 style={{ marginTop: 0 }}>
                {locale === "ur" ? "رازداری کا جائزہ اور اشاعت" : "Privacy Review & Publish"}
              </h2>
              <p className="meta">
                {locale === "ur"
                  ? "صرف آپ کا علاقہ ظاہر ہوگا۔ مکان نمبر اور فون صرف آپ کے منتخب کردہ فرد کو ملے گا۔"
                  : "Only your Lahore neighbourhood is public. Exact address & phone unlock ONLY for the person you hire."}
              </p>
            </div>

            <div className="notice notice-privacy">
              <IconLock size={18} aria-hidden="true" />
              <div>
                <strong>{title || "Your Request"}</strong>
                <p style={{ marginTop: 4, fontSize: "0.86rem" }}>
                  {selectedCat?.name} · {selectedArea?.name}, Lahore · {timingSummary} ·{" "}
                  {pricingChoice === "offer" && price
                    ? `${pkr(Number(price))} (${offerNegotiable ? "Negotiable" : "Fixed"})`
                    : budgetMin || budgetMax
                    ? `${budgetMin ? pkr(Number(budgetMin)) : "Any"} – ${budgetMax ? pkr(Number(budgetMax)) : "Any"}`
                    : "Open for Quotes"}
                </p>
              </div>
            </div>

            <div className="field">
              <label htmlFor="post-landmark">
                {locale === "ur" ? "قریبی مشہور جگہ یا بلاک (اختیاری، خفیہ)" : "Nearby landmark or block (optional, kept private)"}
              </label>
              <input
                id="post-landmark"
                type="text"
                dir="auto"
                maxLength={120}
                placeholder={locale === "ur" ? "مثلاً: لبرٹی چوک کے قریب، بلاک سی" : "e.g. Near Liberty Market, Block C (no house number yet)"}
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="post-phone">{locale === "ur" ? "آپ کا موبائل نمبر (صرف تصدیق اور بکنگ کے لیے)" : "Your mobile number (private — for OTP & booking)"}</label>
              <input
                id="post-phone"
                type="tel"
                dir="ltr"
                placeholder="0300 1234567"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                aria-invalid={Boolean(errors.phone)}
              />
              {errors.phone && <span className="field-error">{errors.phone}</span>}
            </div>

            {serverError && <div className="msg msg-error">{serverError}</div>}

            <div className="row-between" style={{ marginTop: 6 }}>
              <button type="button" className="btn" onClick={() => setStep(2)} disabled={submitting}>
                <IconArrowLeft size={16} className="rtl-flip" aria-hidden="true" />
                <span>{locale === "ur" ? "پیچھے" : "Back"}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleFinalPublish}
                disabled={submitting || isAutoPublishing}
              >
                <IconCheck size={16} aria-hidden="true" />
                <span>
                  {submitting || isAutoPublishing
                    ? locale === "ur"
                      ? "شائع ہو رہا ہے..."
                      : "Publishing…"
                    : !user
                    ? locale === "ur"
                      ? "فون تصدیق کر کے شائع کریں"
                      : "Verify Phone & Publish"
                    : locale === "ur"
                    ? "درخواست شائع کریں (مفت)"
                    : "Publish Request (Free)"}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
