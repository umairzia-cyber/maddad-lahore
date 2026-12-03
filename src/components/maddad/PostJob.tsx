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
import { CATEGORY_KEYWORDS, CATEGORY_TITLE_PLACEHOLDERS } from "../../../shared/constants";
import type { AppUser, AreaOption, CategoryOption } from "./types";
import { looksLikePhone, pkr } from "./shared";
import { useI18n } from "./I18nContext";

interface PostJobProps {
  user: AppUser | null;
  categories: CategoryOption[];
  areas: AreaOption[];
  initialCategory?: string | null;
  photoUploadsEnabled?: boolean;
  onNeedAuth: (suggestedPhone?: string, preferredRole?: "customer" | "worker") => void;
  onBecomeProvider?: () => void;
  onSuccess: (jobId: string) => void;
  onViewMarketplace: () => void;
}

const GUEST_DRAFT_KEY = "maddad_guest_draft_job_v2";
const POST_AFTER_AUTH_KEY = "maddad_post_after_auth";

type ListingType = "service_request" | "service_offer" | "job_opportunity";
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
  onBecomeProvider,
  onSuccess,
  onViewMarketplace,
}: PostJobProps) {
  const { locale } = useI18n();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Describe-First + Auto Category + Lahore Area
  const [listingType, setListingType] = useState<ListingType>("service_request");
  const [title, setTitle] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [categoryQuery, setCategoryQuery] = useState<string>("");
  const [userPickedCategory, setUserPickedCategory] = useState<boolean>(Boolean(initialCategory));
  const [autoDetected, setAutoDetected] = useState<DetectedCategoryResult | null>(null);
  const [areaId, setAreaId] = useState<string>(areas[0]?.id ? String(areas[0].id) : "1");

  const isOffer = listingType === "service_offer";
  const isGig = listingType === "job_opportunity";

  type TabDraft = {
    title: string;
    description: string;
    price: string;
    budgetMin: string;
    budgetMax: string;
    landmark: string;
    pricingChoice: "quotes" | "offer";
    offerNegotiable: boolean;
    urgency: UrgencyMode;
    femaleProviderOnly: boolean;
  };
  const tabDraftsRef = useRef<Partial<Record<ListingType, TabDraft>>>({});

  const handleSelectListingType = (next: ListingType) => {
    if (next === listingType) return;
    tabDraftsRef.current[listingType] = {
      title,
      description,
      price,
      budgetMin,
      budgetMax,
      landmark,
      pricingChoice,
      offerNegotiable,
      urgency,
      femaleProviderOnly,
    };

    const restored = tabDraftsRef.current[next];
    setListingType(next);
    setErrors({});

    if (restored) {
      setTitle(restored.title);
      setDescription(restored.description);
      setPrice(restored.price);
      setBudgetMin(restored.budgetMin);
      setBudgetMax(restored.budgetMax);
      setLandmark(restored.landmark);
      setPricingChoice(next === "service_offer" ? "offer" : restored.pricingChoice);
      setOfferNegotiable(restored.offerNegotiable);
      setUrgency(restored.urgency);
      setFemaleProviderOnly(restored.femaleProviderOnly);
    } else {
      setTitle("");
      setDescription("");
      setPrice("");
      setBudgetMin("");
      setBudgetMax("");
      setLandmark("");
      setPricingChoice(next === "service_offer" ? "offer" : "quotes");
      setOfferNegotiable(true);
      setUrgency(next === "service_offer" ? "flexible" : "asap");
      setFemaleProviderOnly(false);
      setAutoDetected(null);
    }
  };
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

      const effectivePricingChoice = payload.listingType === "service_offer" ? "offer" : payload.pricingChoice;
      const resolvedPricingModel = resolvePricingModel(
        effectivePricingChoice,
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
      if (payload.listingType !== "service_offer") {
        if (payload.urgency === "today") {
          fd.set("preferredAt", new Date(Date.now() + 4 * 3600 * 1000).toISOString());
        } else if (payload.urgency === "tomorrow") {
          fd.set("preferredAt", new Date(Date.now() + 24 * 3600 * 1000).toISOString());
        } else if (payload.urgency === "scheduled" && payload.scheduleDate) {
          const hhmm = payload.scheduleTime && /^\d{2}:\d{2}$/.test(payload.scheduleTime) ? payload.scheduleTime : "14:00";
          fd.set("preferredAt", `${payload.scheduleDate}T${hhmm}`);
        }
      }

      if (effectivePricingChoice === "offer" && payload.price) {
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
        if (!currentDesc.includes("خاتون") && !currentDesc.includes("Female ")) {
          const femalePrefix =
            payload.listingType === "service_offer"
              ? "[Female Service Provider / خاتون کاریگر]"
              : payload.listingType === "job_opportunity"
              ? "[Female Applicant Preferred / خاتون]"
              : "[Female Provider Requested / خاتون کاریگر]";
          fd.set("description", `${femalePrefix} ${currentDesc}`);
        }
      }

      try {
        const res = await createAndPublishJobAction(null, fd);
        if (res?.error) {
          setServerError(res.error);
          if (typeof window !== "undefined") sessionStorage.removeItem(POST_AFTER_AUTH_KEY);
        } else {
          if (typeof window !== "undefined") {
            localStorage.removeItem(GUEST_DRAFT_KEY);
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
      const raw = localStorage.getItem(GUEST_DRAFT_KEY) || sessionStorage.getItem(GUEST_DRAFT_KEY);
      const shouldAutoPost = sessionStorage.getItem(POST_AFTER_AUTH_KEY) === "true";

      if (raw) {
        const d = JSON.parse(raw);
        const savedTitle = typeof d?.title === "string" ? d.title.trim() : "";
        const savedDesc = typeof d?.description === "string" ? d.description.trim() : "";
        const savedLandmark = typeof d?.landmark === "string" ? d.landmark.trim() : "";
        // Purge stray 1-2 character junk drafts (like an accidental single letter "H")
        if (savedTitle.length < 3 && savedDesc.length < 3 && savedLandmark.length < 3) {
          localStorage.removeItem(GUEST_DRAFT_KEY);
          sessionStorage.removeItem(GUEST_DRAFT_KEY);
        } else if (d) {
          if (d.listingType) setListingType(d.listingType);
          // Never overwrite an explicit category passed via URL/navigation prop
          if (d.categoryId && !initialCategory) {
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

          const needsProviderFirst = d.listingType === "service_offer" && !user?.is_worker;
          if (user && user.id !== "guest" && shouldAutoPost && !needsProviderFirst && !autoPublishTriggered.current) {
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
    const t = title.trim();
    const desc = description.trim();
    const lm = landmark.trim();
    if (!t && !desc && !lm) {
      try {
        localStorage.removeItem(GUEST_DRAFT_KEY);
        sessionStorage.removeItem(GUEST_DRAFT_KEY);
      } catch {
        // ignore
      }
      setDraftRestored(false);
      return;
    }
    if (t.length < 3 && desc.length < 3 && lm.length < 3) return;
    try {
      localStorage.setItem(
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
    if (!initialCategory) {
      if (!title.trim() && !description.trim()) {
        setCategoryId("");
        setUserPickedCategory(false);
        setAutoDetected(null);
      }
      return;
    }
    const match = categories.find((c) => c.slug.toLowerCase().includes(initialCategory.toLowerCase()));
    if (match) {
      setCategoryId(String(match.id));
      setUserPickedCategory(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      if (!userPickedCategory) setCategoryId("");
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
      localStorage.removeItem(GUEST_DRAFT_KEY);
      sessionStorage.removeItem(GUEST_DRAFT_KEY);
      sessionStorage.removeItem(POST_AFTER_AUTH_KEY);
    }
    tabDraftsRef.current = {};
    setDraftRestored(false);
    setStep(1);
    setTitle("");
    setDescription("");
    setLandmark("");
    setPrice("");
    setBudgetMin("");
    setBudgetMax("");
    setUrgency("asap");
    setCategoryId("");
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
    if (!categoryId || !categories.some((c) => String(c.id) === categoryId)) {
      errs.category =
        locale === "ur"
          ? "براہ کرم کیٹیگری منتخب کریں تاکہ قریبی کاریگر آپ کی درخواست دیکھ سکیں۔"
          : "Please select a category so nearby Lahore pros can find your request.";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateStep2 = () => {
    const errs: Record<string, string> = {};
    if (!isOffer && urgency === "scheduled") {
      if (!scheduleDate) {
        errs.schedule = locale === "ur" ? "براہ کرم تاریخ منتخب کریں۔" : "Please pick an appointment date.";
      } else {
        const dt = new Date(`${scheduleDate}T${scheduleTime || "14:00"}:00+05:00`);
        if (isNaN(dt.getTime()) || dt.getTime() < Date.now() - 1800_000) {
          errs.schedule = locale === "ur" ? "منتخب وقت مستقبل کا ہونا چاہیے۔" : "Scheduled appointment must be in the future.";
        }
      }
    }
    const effectiveChoice = isOffer ? "offer" : pricingChoice;
    if (effectiveChoice === "offer") {
      const p = Number(price);
      if (!p || p < 100) {
        errs.price =
          locale === "ur"
            ? "کم از کم 100 روپے درج کریں۔"
            : isOffer
            ? "Enter your service rate or starting price (minimum Rs 100)."
            : "Enter a valid amount (minimum Rs 100).";
      }
    } else {
      const lo = Number(budgetMin);
      const hi = Number(budgetMax);
      if (lo && hi && lo > hi) errs.price = locale === "ur" ? "کم از کم رقم زیادہ سے زیادہ سے کم ہونا چاہیے۔" : "Minimum amount cannot exceed maximum amount.";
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
          localStorage.setItem(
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
      onNeedAuth(contactPhone.trim(), isOffer ? "worker" : "customer");
      return;
    }

    if (isOffer && !user.is_worker) {
      setServerError(
        locale === "ur"
          ? "سروس آفر شائع کرنے کے لیے پہلے پرووائیڈر اکاؤنٹ اور 1 منٹ کی CNIC تصدیق مکمل کریں۔"
          : "Activate your Provider profile and complete the 1-minute CNIC check before publishing a service offer.",
      );
      if (onBecomeProvider) onBecomeProvider();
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

  const filteredCategories = categoryQuery.trim()
    ? categories.filter((c) => {
        const q = categoryQuery.trim().toLowerCase();
        const kw = CATEGORY_KEYWORDS[c.slug] || "";
        return (
          c.name.toLowerCase().includes(q) ||
          (c.name_ur && c.name_ur.toLowerCase().includes(q)) ||
          c.slug.toLowerCase().includes(q) ||
          kw.includes(q)
        );
      })
    : categories;

  const timingSummary = isOffer
    ? urgency === "asap"
      ? locale === "ur" ? "آج دستیاب" : "Available Today"
      : urgency === "today"
      ? locale === "ur" ? "ورکنگ ڈیز" : "Weekdays"
      : urgency === "tomorrow"
      ? locale === "ur" ? "ویک اینڈز" : "Weekends"
      : locale === "ur" ? "لچکدار اوقات" : "Flexible Schedule"
    : isGig
    ? urgency === "asap"
      ? locale === "ur" ? "فوری آغاز" : "Start Immediately"
      : urgency === "today"
      ? locale === "ur" ? "پارٹ ٹائم / شفٹ" : "Part-Time / Shift"
      : urgency === "scheduled"
      ? `${scheduleDate} · ${scheduleTime}`
      : locale === "ur" ? "ماہانہ / مستقل" : "Monthly / Ongoing"
    : urgency === "asap"
    ? locale === "ur" ? "فوری / ہنگامی" : "Urgent / ASAP"
    : urgency === "today"
    ? locale === "ur" ? "آج ہی" : "Today"
    : urgency === "tomorrow"
    ? locale === "ur" ? "کل" : "Tomorrow"
    : urgency === "scheduled"
    ? `${scheduleDate} · ${scheduleTime}`
    : locale === "ur" ? "مناسب وقت" : "Flexible";

  const step2NavLabel = isOffer
    ? locale === "ur" ? "دستیابی اور ریٹ" : "Availability & Rate"
    : isGig
    ? locale === "ur" ? "اوقات اور تنخواہ" : "Schedule & Pay"
    : locale === "ur" ? "وقت، قیمت اور تصاویر" : "Timing, Price & Photos";

  return (
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <div className="card">
        {isAutoPublishing && (
          <div className="msg msg-ok">
            <IconShieldCheck size={20} aria-hidden="true" />
            <div>
              <strong>
                {locale === "ur"
                  ? "موبائل تصدیق ہو گئی! آپ کی پوسٹ شائع کی جا رہی ہے..."
                  : isOffer
                  ? "Phone verified! Publishing your service offer live…"
                  : isGig
                  ? "Phone verified! Publishing your local gig live…"
                  : "Phone verified! Publishing your request live…"}
              </strong>
              <p className="hint" style={{ marginTop: 2 }}>
                {isOffer
                  ? locale === "ur"
                    ? "آپ کی سروس لاہور ڈائریکٹری میں شامل کی جا رہی ہے۔"
                    : "Listing your service in Lahore's directory right now."
                  : locale === "ur"
                  ? "قریبی لاہور افراد کو اطلاع بھیجی جا رہی ہے۔"
                  : "Alerting nearby Lahore pros right now."}
              </p>
            </div>
          </div>
        )}

        {/* Single Adaptive Status Banner (never stacks two banners) */}
        {!isAutoPublishing &&
          (isOffer && (!user || !user.is_worker) ? (
            <div
              style={{
                padding: "12px 14px",
                borderRadius: "var(--r-sm)",
                background: "var(--ok-soft)",
                border: "1px solid var(--ok-border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
                fontSize: "0.83rem",
                color: "var(--text-2)",
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 9, flex: "1 1 280px" }}>
                <IconShieldCheck size={18} style={{ color: "var(--ok-text)", flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
                <div>
                  <div style={{ fontWeight: 700, color: "var(--ok-text)", marginBottom: 2 }}>
                    {locale === "ur"
                      ? "پرووائیڈر اکاؤنٹ اور 1 منٹ کی CNIC تصدیق ضروری ہے"
                      : "Provider Account & 1-Minute CNIC Check Required"}
                  </div>
                  <span style={{ lineHeight: 1.45 }}>
                    {!user
                      ? locale === "ur"
                        ? "سروس آفر شائع کرنے کے لیے پرووائیڈر اکاؤنٹ اور شناختی کارڈ چیک درکار ہے۔ آپ کی تفصیل محفوظ رہے گی اور شائع کرنے سے پہلے تصدیق مکمل ہوگی۔"
                        : "Listing a service requires a Provider account & CNIC check. Your progress auto-saves — you'll verify your phone & upload your CNIC before publishing."
                      : locale === "ur"
                        ? "آپ بطور کسٹمر لاگ اِن ہیں۔ سروس آفر شائع کرنے سے پہلے اپنا پرووائیڈر پروفائل اور CNIC تصدیق مکمل کریں۔"
                        : "You're signed in as a Customer. Activate your Provider profile & 1-minute CNIC check before publishing a service offer."}
                  </span>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                {draftRestored && (
                  <button type="button" className="btn btn-ghost btn-sm" style={{ fontSize: "0.78rem" }} onClick={handleClearDraft}>
                    {locale === "ur" ? "ڈرافٹ صاف کریں" : "Clear draft"}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ borderColor: "var(--ok-border)", color: "var(--ok-text)", fontWeight: 700 }}
                  onClick={() => {
                    if (onBecomeProvider) onBecomeProvider();
                    else onNeedAuth(contactPhone.trim() || undefined, "worker");
                  }}
                >
                  <span>
                    {!user
                      ? locale === "ur" ? "پرووائیڈر رجسٹر کریں →" : "Register as Provider →"
                      : locale === "ur" ? "CNIC اور پروفائل مکمل کریں →" : "Complete Provider & CNIC Check →"}
                  </span>
                </button>
              </div>
            </div>
          ) : !user ? (
            <div
              style={{
                padding: "10px 14px",
                borderRadius: "var(--r-sm)",
                background: "var(--violet-soft)",
                border: "1px solid var(--violet-line)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                flexWrap: "wrap",
                fontSize: "0.82rem",
                color: "var(--text-2)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, flex: "1 1 260px" }}>
                <IconShieldCheck
                  size={16}
                  style={{ color: draftRestored ? "var(--ok-text)" : "var(--violet-400)", flexShrink: 0 }}
                  aria-hidden="true"
                />
                <span>
                  {draftRestored
                    ? locale === "ur"
                      ? "آپ کا محفوظ ڈرافٹ بحال ہو گیا ہے · شائع کرنے کے لیے تیار ہوں تو 30 سیکنڈ میں فون تصدیق کریں۔"
                      : "Saved draft restored · Verify your phone (30 sec) when ready to publish."
                    : locale === "ur"
                      ? "شروع کرنے کے لیے سائن اپ ضروری نہیں — آپ کی تفصیل خودکار محفوظ ہوتی رہے گی اور شائع کرنے سے پہلے 30 سیکنڈ میں فون تصدیق ہوگی۔"
                      : "No sign-up needed to start — your progress auto-saves, and you'll verify your phone (30 sec) before publishing."}
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                {draftRestored && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ fontSize: "0.78rem", color: "var(--text-3)" }}
                    onClick={handleClearDraft}
                  >
                    {locale === "ur" ? "ڈرافٹ صاف کریں" : "Clear draft"}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ fontSize: "0.78rem", color: "var(--violet-300)", fontWeight: 700 }}
                  onClick={() => onNeedAuth(contactPhone.trim() || undefined, "customer")}
                >
                  {locale === "ur" ? "لاگ اِن کریں" : "Sign in"}
                </button>
              </div>
            </div>
          ) : draftRestored ? (
            <div className="notice notice-info" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
              <div className="row" style={{ gap: 8 }}>
                <IconShieldCheck size={18} aria-hidden="true" />
                <span>{locale === "ur" ? "آپ کا محفوظ ڈرافٹ بحال ہو گیا ہے۔" : "Your saved draft was restored."}</span>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleClearDraft}>
                {locale === "ur" ? "ڈرافٹ صاف کریں" : "Clear draft"}
              </button>
            </div>
          ) : null)}

        {/* 3-Step Progress Bar */}
        <div>
          <div className="row-between" style={{ marginBottom: 10 }}>
            <span className="hero-eyebrow" style={{ margin: 0 }}>
              {locale === "ur"
                ? `مرحلہ ${step} از 3 · ${step === 1 ? "تفصیل اور علاقہ" : step === 2 ? step2NavLabel : "رازداری اور اشاعت"}`
                : `Step ${step} of 3 · ${step === 1 ? "Details & Area" : step === 2 ? step2NavLabel : "Privacy & Publish"}`}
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
                {isOffer
                  ? locale === "ur" ? "لاہور میں اپنی سروس پیش کریں" : "Offer your service in Lahore"
                  : isGig
                  ? locale === "ur" ? "لاہور میں مقامی ملازمت یا گگ پوسٹ کریں" : "Post a local gig or hiring role in Lahore"
                  : locale === "ur" ? "لاہور میں کام کی درخواست پوسٹ کریں" : "Post a service request in Lahore"}
              </h1>
              <p className="meta">
                {isOffer
                  ? locale === "ur"
                    ? "اپنی مہارت اور ریٹ درج کریں — لاہور کے کسٹمرز آپ کو براہ راست میسج کریں گے۔"
                    : "List your skill and rate — Lahore customers discover you directly in Explore and message you."
                  : isGig
                  ? locale === "ur"
                    ? "ماہانہ، پارٹ ٹائم یا ایونٹ اسٹاف کے لیے اوقات اور ذمہ داریاں لکھیں۔"
                    : "Great for hiring monthly, part-time, or event help — tutors, maids, drivers, cooks, or helpers."
                  : locale === "ur"
                    ? "اپنے الفاظ میں لکھیں (اردو یا انگلش) — کیٹیگری خودکار منتخب ہو جائے گی اور قریبی کاریگروں کو اطلاع ملے گی۔"
                    : "Describe it in English, Urdu, or Roman Urdu — we auto-match the category and alert nearby Lahore pros."}
              </p>
            </div>

            <div className="field">
              <span className="label">{locale === "ur" ? "پوسٹ کی قسم" : "Listing type"}</span>
              <div className="chips">
                {[
                  { id: "service_request", labelEn: "Need Help", labelUr: "مدد چاہیے", icon: <IconCheck size={15} /> },
                  { id: "service_offer", labelEn: "Offer Service", labelUr: "سروس پیش کریں", icon: <IconShieldCheck size={15} /> },
                  { id: "job_opportunity", labelEn: "Local Gig", labelUr: "مقامی گگ / ملازمت", icon: <IconBriefcase size={15} /> },
                ].map((opt) => {
                  const isActive = listingType === opt.id;
                  const isEmeraldOffer = opt.id === "service_offer" && isActive;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className="chip"
                      aria-pressed={isActive}
                      style={
                        isEmeraldOffer
                          ? { background: "var(--ok-soft)", borderColor: "var(--ok-border)", color: "var(--ok-text)" }
                          : undefined
                      }
                      onClick={() => handleSelectListingType(opt.id as ListingType)}
                    >
                      {opt.icon}
                      <span>{locale === "ur" ? opt.labelUr : opt.labelEn}</span>
                    </button>
                  );
                })}
              </div>
              {isOffer && (
                <p className="hint" style={{ marginTop: 4 }}>
                  {locale === "ur"
                    ? "سروس آفرز براہ راست کسٹمرز کے لیے شائع ہوتی ہیں (اس پر بولی نہیں لگتی، لوگ آپ کو براہ راست میسج کرتے ہیں)۔"
                    : "Service offers appear in Lahore's directory for customers to message you directly (no provider bidding)."}
                </p>
              )}
              {isGig && (
                <p className="hint" style={{ marginTop: 4 }}>
                  {locale === "ur"
                    ? "مقامی امیدوار اپنے تجربے اور متوقع تنخواہ کے ساتھ پرائیویٹ آفر بھیجیں گے۔"
                    : "Local Lahore applicants send private pitches with their experience and expected pay."}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor="post-title">
                {isOffer
                  ? locale === "ur" ? "آپ کی سروس کا عنوان" : "Service Title"
                  : isGig
                  ? locale === "ur" ? "ملازمت یا گگ کا عنوان" : "Role / Gig Title"
                  : locale === "ur" ? "مختصر عنوان" : "Short Title"}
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
                  isOffer
                    ? locale === "ur"
                      ? "مثلاً: ڈی ایچ اے میں ہوم برائیڈل مہندی اور میک اپ آرٹسٹ"
                      : "e.g. Home bridal mehndi & party makeup artist"
                    : isGig
                    ? locale === "ur"
                      ? "مثلاً: پارٹ ٹائم O-Level میتھ ٹیوٹر یا فیملی ڈرائیور"
                      : "e.g. Part-time O-Level Math tutor or family driver"
                    : locale === "ur"
                    ? "مثلاً: اپنے کام کا مختصر عنوان لکھیں"
                    : (selectedCat?.slug && CATEGORY_TITLE_PLACEHOLDERS[selectedCat.slug]) || "e.g. Describe the service you need in Lahore"
                }
              />
              <div className="row-between">
                {errors.title ? <span id="err-title" className="field-error">{errors.title}</span> : <span />}
                <span className="field-counter">{title.length}/120</span>
              </div>
            </div>

            <div className="field">
              <label htmlFor="post-desc">
                {isOffer
                  ? locale === "ur" ? "سروس کی تفصیل اور تجربہ" : "What's Included & Experience"
                  : isGig
                  ? locale === "ur" ? "ذمہ داریاں، اوقات اور شرائط" : "Duties, Hours & Requirements"
                  : locale === "ur" ? "کام کی تفصیل" : "Work Details"}
              </label>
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
                  isOffer
                    ? locale === "ur"
                      ? "اپنے پیکیج، تجربے، اور سامان کی تفصیل لکھیں۔ فون نمبر یہاں مت لکھیں۔"
                      : "Share what's included, years of experience, tools/products you bring, and package notes. Keep phone numbers private."
                    : isGig
                    ? locale === "ur"
                      ? "شفٹ اوقات، ہفتے کے دن، ذمہ داریاں اور مطلوبہ تجربہ لکھیں۔ فون نمبر مت لکھیں۔"
                      : "Mention shift timings, days per week, duties, and required experience. Keep phone numbers private."
                    : locale === "ur"
                    ? "واضح تفصیل لکھیں: کام کی نوعیت، تعداد یا کوئی خاص ترجیح۔ فون نمبر یا مکان نمبر یہاں مت لکھیں۔"
                    : "Describe the issue, quantity, room, or any preferences. Keep phone numbers and house numbers private."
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

            {/* Smart Auto-Matched & Searchable Category Box */}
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
              <input
                type="search"
                value={categoryQuery}
                onChange={(e) => setCategoryQuery(e.target.value)}
                placeholder={
                  locale === "ur"
                    ? "کیٹیگری تلاش کریں (مثلاً: home, tutor, paint, AC, darzi)..."
                    : "Filter categories (e.g. home, tutor, paint, AC, darzi)..."
                }
                style={{ marginBottom: 6 }}
              />
              {categoryQuery.trim().length > 0 && filteredCategories.length > 0 && (
                <div className="chips" style={{ marginBottom: 6 }}>
                  {filteredCategories.slice(0, 6).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="chip"
                      aria-pressed={String(c.id) === categoryId}
                      onClick={() => {
                        setCategoryId(String(c.id));
                        setUserPickedCategory(true);
                        setCategoryQuery("");
                      }}
                    >
                      {locale === "ur" && c.name_ur ? c.name_ur : c.name}
                    </button>
                  ))}
                </div>
              )}
              <select
                id="post-category"
                value={categoryId}
                onChange={(e) => {
                  const val = e.target.value;
                  setCategoryId(val);
                  setUserPickedCategory(Boolean(val));
                  if (val && errors.category) {
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.category;
                      return next;
                    });
                  }
                }}
              >
                <option value="">
                  {locale === "ur" ? "کیٹیگری منتخب کریں..." : "Select a category..."}
                </option>
                {(filteredCategories.length > 0 ? filteredCategories : categories).map((c) => (
                  <option key={c.id} value={c.id}>
                    {locale === "ur" && c.name_ur ? `${c.name_ur} (${c.name})` : `${c.name}${c.name_ur ? ` — ${c.name_ur}` : ""}`}
                  </option>
                ))}
              </select>
              {errors.category && <div className="field-err">{errors.category}</div>}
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
                <label htmlFor="post-area">
                  {isOffer
                    ? locale === "ur" ? "سروس کا بنیادی علاقہ" : "Primary Service Area"
                    : isGig
                    ? locale === "ur" ? "کام کا علاقہ" : "Work Location"
                    : locale === "ur" ? "لاہور کا علاقہ / محلہ" : "Service Location"}
                </label>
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
                <span>{locale === "ur" ? `جاری رکھیں: ${step2NavLabel}` : `Continue to ${step2NavLabel}`}</span>
                <IconArrowRight size={16} className="rtl-flip" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: SCHEDULE / AVAILABILITY, TAILORED PRICING & PHOTOS */}
        <form ref={photoFormRef} style={{ display: step === 2 ? "flex" : "none", flexDirection: "column", gap: 18 }}>
          <div>
            <h2 style={{ marginTop: 0 }}>{step2NavLabel}</h2>
            <p className="meta">
              {isOffer
                ? locale === "ur"
                  ? "اپنی دستیابی، سروس ریٹ اور کام کی تصاویر شامل کریں۔"
                  : "Set your availability, starting or fixed rate, and optional portfolio work samples."
                : isGig
                ? locale === "ur"
                  ? "شفٹ/آغاز کا وقت اور تنخواہ یا متوقع ریٹ طے کریں۔"
                  : "Set the role schedule, pay structure, and optional workplace photos."
                : locale === "ur"
                ? "فوری مدد، آج/کل، یا مخصوص تاریخ اور وقت منتخب کریں۔"
                : "Choose when you need help, how you want to price it, and optional reference photos."}
            </p>
          </div>

          <div className="field">
            <span className="label">
              {isOffer
                ? locale === "ur" ? "آپ کی دستیابی" : "Your availability"
                : isGig
                ? locale === "ur" ? "آغاز اور شیڈول" : "Start & schedule"
                : locale === "ur" ? "کام کب کروانا ہے؟" : "When do you need help?"}
            </span>
            <div className="quick-chips">
              {(isOffer
                ? [
                    { id: "asap", en: "Available Today", ur: "آج دستیاب" },
                    { id: "today", en: "Weekdays", ur: "ورکنگ ڈیز" },
                    { id: "tomorrow", en: "Weekends & Events", ur: "ویک اینڈز اور ایونٹس" },
                    { id: "flexible", en: "Flexible / By Appointment", ur: "ملاقات کے مطابق" },
                  ]
                : isGig
                ? [
                    { id: "asap", en: "Start Immediately", ur: "فوری آغاز" },
                    { id: "today", en: "Part-Time / Shift", ur: "پارٹ ٹائم / شفٹ" },
                    { id: "flexible", en: "Monthly / Ongoing", ur: "ماہانہ / مستقل" },
                    { id: "scheduled", en: "Specific Event Date", ur: "مخصوص تاریخ اور وقت" },
                  ]
                : [
                    { id: "asap", en: "Urgent / ASAP", ur: "فوری / ہنگامی" },
                    { id: "today", en: "Today", ur: "آج ہی" },
                    { id: "tomorrow", en: "Tomorrow", ur: "کل" },
                    { id: "scheduled", en: "Schedule Date & Time", ur: "تاریخ اور وقت طے کریں" },
                    { id: "flexible", en: "Flexible", ur: "مناسب وقت" },
                  ]
              ).map((t) => (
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

          {!isOffer && urgency === "scheduled" && (
            <div className="card-subtle" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="row" style={{ gap: 6 }}>
                <IconClock size={16} aria-hidden="true" />
                <strong>{locale === "ur" ? "ملاقات / سروس کی تاریخ اور وقت" : "Pick your date & time"}</strong>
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

          {(isOffer || isGig || ["7", "9", "10", "11"].includes(categoryId) || autoDetected?.femaleProviderSuggested || femaleProviderOnly) && (
            <label className="check" style={{ padding: 12, borderRadius: "var(--r-sm)", background: "var(--graphite-1)", border: "1px solid var(--line)" }}>
              <input
                type="checkbox"
                checked={femaleProviderOnly}
                onChange={(e) => setFemaleProviderOnly(e.target.checked)}
              />
              <span>
                <strong>
                  {isOffer
                    ? locale === "ur" ? "خاتون سروس فراہم کنندہ (خاتون کاریگر)" : "Female service provider (خاتون کاریگر)"
                    : isGig
                    ? locale === "ur" ? "خاتون امیدوار کی ترجیح" : "Female applicant preferred"
                    : locale === "ur" ? "صرف خاتون پروفیشنل کی ترجیح" : "Prefer a female provider"}
                </strong>
                <span className="hint" style={{ display: "block" }}>
                  {isOffer
                    ? locale === "ur"
                      ? "خواتین اور فیملی گھرانوں کے لیے آپ کی پروفائل نمایاں ہوگی۔"
                      : "Highlights you for women-only & family households across Lahore."
                    : isGig
                    ? locale === "ur"
                      ? "خاتون ٹیوٹر، ملازمہ یا اسٹاف کی ترجیح واضح طور پر درج ہوگی۔"
                      : "Highlights preference for female tutor, maid, or staff."
                    : locale === "ur"
                    ? "آپ کی درخواست پر خاتون سروس فراہم کنندہ کی ترجیح واضح طور پر درج ہوگی۔"
                    : "Highlights that you prefer a female provider (ideal for salon, mehndi, tailoring, maids, or tuition)."}
                </span>
              </span>
            </label>
          )}

          {/* Tailored Pricing / Service Rate / Gig Compensation */}
          {isOffer ? (
            <div className="stack-sm">
              <div className="field">
                <label htmlFor="post-price">
                  {offerNegotiable
                    ? locale === "ur" ? "ابتدائی ریٹ (روپے)" : "Starting price (PKR)"
                    : locale === "ur" ? "مقررہ سروس ریٹ (روپے)" : "Fixed service rate (PKR)"}
                </label>
                <input
                  id="post-price"
                  type="number"
                  inputMode="numeric"
                  min={100}
                  step={50}
                  placeholder={String(selectedCat?.typical_min_pkr || 2500)}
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
                  {locale === "ur" ? "ابتدائی / بات چیت کے قابل" : "Starting from / Negotiable"}
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={!offerNegotiable}
                  onClick={() => setOfferNegotiable(false)}
                >
                  {locale === "ur" ? "مقررہ ریٹ (Fixed)" : "Fixed rate"}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="field">
                <span className="label">
                  {isGig
                    ? locale === "ur" ? "تنخواہ / معاوضہ کا طریقہ" : "Pay / compensation"
                    : locale === "ur" ? "قیمت کا طریقہ" : "How would you like pricing?"}
                </span>
                <div className="grid grid-2" style={{ gap: 10 }}>
                  <button
                    type="button"
                    className="card-subtle"
                    style={{
                      textAlign: "start",
                      cursor: "pointer",
                      border: pricingChoice === "quotes" ? "2px solid var(--emerald-700)" : "1px solid var(--line)",
                      background: pricingChoice === "quotes" ? "var(--emerald-soft)" : "var(--surface)",
                    }}
                    onClick={() => setPricingChoice("quotes")}
                  >
                    <strong style={{ display: "block" }}>
                      {isGig
                        ? locale === "ur" ? "1. متوقع تنخواہ پوچھیں" : "1. Ask Expected Pay"
                        : locale === "ur" ? "1. ریٹس منگوائیں (بہترین)" : "1. Compare Quotes (Recommended)"}
                    </strong>
                    <span className="hint" style={{ display: "block", marginTop: 4 }}>
                      {isGig
                        ? locale === "ur"
                          ? "امیدوار اپنے متوقع ریٹ یا تنخواہ کے ساتھ آفر بھیجیں گے۔"
                          : "Local applicants share their expected rate or salary."
                        : locale === "ur"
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
                      {isGig
                        ? locale === "ur" ? "2. تنخواہ / ریٹ مقرر کریں" : "2. Set Pay / Salary"
                        : locale === "ur" ? "2. اپنی قیمت تجویز کریں" : "2. Name My Price"}
                    </strong>
                    <span className="hint" style={{ display: "block", marginTop: 4 }}>
                      {isGig
                        ? locale === "ur"
                          ? "ماہانہ یا فی شفٹ معاوضہ درج کریں (مقررہ یا بات چیت کے قابل)۔"
                          : "State the offered PKR pay (fixed or negotiable)."
                        : locale === "ur"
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
                      ? locale === "ur" ? "اندازاً رینج چھپائیں" : "Hide optional budget range"
                      : locale === "ur" ? "+ اندازاً بجٹ شامل کریں (اختیاری)" : "+ Add an optional rough range"}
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
                    <label htmlFor="post-price">
                      {isGig
                        ? locale === "ur" ? "تنخواہ / معاوضہ (روپے)" : "Offered pay / salary (PKR)"
                        : locale === "ur" ? "رقم (روپے)" : "Your offered amount (PKR)"}
                    </label>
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
            </>
          )}

          {errors.price && <span className="field-error">{errors.price}</span>}

          {photoUploadsEnabled && (
            <ImagePicker
              name="photos"
              max={3}
              label={
                isOffer
                  ? locale === "ur" ? "پورٹ فولیو / کام کی تصاویر (اختیاری، زیادہ سے زیادہ 3)" : "Portfolio & work samples (optional, up to 3)"
                  : isGig
                  ? locale === "ur" ? "کام کی جگہ یا ایونٹ کی تصاویر (اختیاری، زیادہ سے زیادہ 3)" : "Workplace or event photos (optional, up to 3)"
                  : locale === "ur" ? "تصاویر یا حوالہ جات (اختیاری، زیادہ سے زیادہ 3)" : "Reference photos (optional, up to 3)"
              }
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
                {isOffer
                  ? locale === "ur"
                    ? "آپ کی سروس لاہور ڈائریکٹری میں ظاہر ہوگی اور کسٹمرز آپ کو براہ راست میسج کر سکیں گے۔"
                    : "Your service appears in Lahore's directory so customers can message you directly. Your phone stays private until you accept."
                  : isGig
                  ? locale === "ur"
                    ? "مقامی امیدوار پرائیویٹ آفر بھیجیں گے — آپ کا فون اور پتا صرف منتخب فرد کو ملے گا۔"
                    : "Applicants send private pitches. Your exact address & phone unlock only when you hire."
                  : locale === "ur"
                  ? "صرف آپ کا علاقہ ظاہر ہوگا۔ مکان نمبر اور فون صرف آپ کے منتخب کردہ فرد کو ملے گا۔"
                  : "Only your Lahore neighbourhood is public. Exact address & phone unlock ONLY for the person you hire."}
              </p>
            </div>

            <div className="notice notice-privacy">
              <IconLock size={18} aria-hidden="true" />
              <div>
                <strong>{title || (isOffer ? "Your Service Offer" : isGig ? "Your Local Gig" : "Your Request")}</strong>
                <p style={{ marginTop: 4, fontSize: "0.86rem" }}>
                  {selectedCat?.name} · {selectedArea?.name}, Lahore · {timingSummary} ·{" "}
                  {(isOffer || pricingChoice === "offer") && price
                    ? `${pkr(Number(price))} (${offerNegotiable ? "Negotiable" : "Fixed"})`
                    : budgetMin || budgetMax
                    ? `${budgetMin ? pkr(Number(budgetMin)) : "Any"} – ${budgetMax ? pkr(Number(budgetMax)) : "Any"}`
                    : isGig
                    ? "Open to Expected Pay"
                    : "Open for Quotes"}
                </p>
              </div>
            </div>

            <div className="field">
              <label htmlFor="post-landmark">
                {isOffer
                  ? locale === "ur" ? "بنیادی علاقہ یا اسٹوڈیو نشانی (اختیاری)" : "Base area or studio landmark (optional)"
                  : isGig
                  ? locale === "ur" ? "کام کی جگہ کے قریب مشہور نشانی (اختیاری، خفیہ)" : "Workplace landmark (optional, kept private)"
                  : locale === "ur" ? "قریبی مشہور جگہ یا بلاک (اختیاری، خفیہ)" : "Nearby landmark or block (optional, kept private)"}
              </label>
              <input
                id="post-landmark"
                type="text"
                dir="auto"
                maxLength={120}
                placeholder={
                  isOffer
                    ? locale === "ur" ? "مثلاً: گلبرگ 3 / ڈی ایچ اے میں ہوم وزٹس" : "e.g. Based in Gulberg III / Home visits across DHA"
                    : locale === "ur" ? "مثلاً: لبرٹی چوک کے قریب، بلاک سی" : "e.g. Near Liberty Market, Block C (no house number yet)"
                }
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
                    ? isOffer
                      ? locale === "ur"
                        ? "پرووائیڈر تصدیق (CNIC) کر کے شائع کریں"
                        : "Verify as Provider & Publish"
                      : locale === "ur"
                      ? "فون تصدیق کر کے شائع کریں"
                      : "Verify Phone & Publish"
                    : isOffer && !user.is_worker
                    ? locale === "ur"
                      ? "پرووائیڈر اور CNIC چیک مکمل کریں"
                      : "Complete Provider & CNIC Check"
                    : isOffer
                    ? locale === "ur" ? "سروس آفر شائع کریں" : "Publish Service Offer"
                    : isGig
                    ? locale === "ur" ? "مقامی گگ شائع کریں" : "Publish Local Gig"
                    : locale === "ur" ? "درخواست شائع کریں" : "Publish Request"}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
