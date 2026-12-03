import React, { useEffect, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { Tabs, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import {
  CATEGORY_KEYWORDS,
  CATEGORY_TITLE_PLACEHOLDERS,
  detectSmartCategory,
  formatPkr,
  looksLikePhone,
  type DetectedCategoryResult,
} from "@shared";
import { api } from "@/api/client";
import { useApp } from "@/context/AppContext";
import {
  Badge,
  BottomSheetModal,
  Button,
  Card,
  Chip,
  FieldInput,
  Notice,
  SegmentedControl,
  tapHaptic,
} from "@/components/ui";
import { appendFileToFormData, pickAndCleanImage, type PickedImage } from "@/utils/media";
import { detectNearestLahoreArea } from "@/utils/location";
import { clearPostDraft, getPostDraft, savePostDraft } from "@/storage/secure";
import { getCategoryVisual, getShadow, RADII } from "@/theme/tokens";

type ListingType = "service_request" | "service_offer" | "job_opportunity";
type UrgencyMode = "asap" | "today" | "tomorrow" | "scheduled" | "flexible";

const LISTING_COPY: Record<
  ListingType,
  {
    step2Label: string;
    titleLabel: string;
    titleLabelUr: string;
    titlePlaceholder: string;
    descLabel: string;
    descLabelUr: string;
    descPlaceholder: string;
    areaLabel: string;
    areaHint: string;
    timingHeading: string;
    femaleLabel: string;
    femaleSub: string;
    femaleTag: string;
    pricingHeading: string;
    photosLabel: string;
    privacyTitle: string;
    privacyBody: string;
    landmarkLabel: string;
    landmarkPlaceholder: string;
    publishCta: string;
    previewBadge: string;
  }
> = {
  service_request: {
    step2Label: "Timing & Price",
    titleLabel: "Short Title",
    titleLabelUr: "مختصر عنوان",
    titlePlaceholder: "e.g. 1.5 ton AC service & gas check",
    descLabel: "Work Details",
    descLabelUr: "کام کی تفصیل",
    descPlaceholder:
      "Describe the issue, quantity, room, or any preferences in English, Roman Urdu, or اردو. Never add phone numbers here.",
    areaLabel: "Service Location",
    areaHint: "Nearby Lahore pros will be alerted first",
    timingHeading: "When do you need this?",
    femaleLabel: "Female provider preferred (خاتون کاریگر)",
    femaleSub: "Ideal for home salon, mehndi, ladies darzi, maids, or tuition",
    femaleTag: "[Female Provider Requested / خاتون کاریگر]",
    pricingHeading: "How would you like to price it?",
    photosLabel: "Reference Photos",
    privacyTitle: "Privacy-First Lahore Matching",
    privacyBody:
      "Only your neighbourhood is shown publicly. Your exact address & phone stay locked until you accept a provider's quote.",
    landmarkLabel: "Nearby Landmark (Optional)",
    landmarkPlaceholder: "e.g. Near Liberty Market / Phase 5 Main Blvd",
    publishCta: "Publish Request",
    previewBadge: "Help Needed",
  },
  service_offer: {
    step2Label: "Availability & Rate",
    titleLabel: "Service Title",
    titleLabelUr: "آپ کی سروس کا عنوان",
    titlePlaceholder: "e.g. Home bridal mehndi & party makeup artist",
    descLabel: "What's Included & Experience",
    descLabelUr: "سروس کی تفصیل اور تجربہ",
    descPlaceholder:
      "Share what's included, years of experience, tools or products you bring, and package details. Never add phone numbers here.",
    areaLabel: "Primary Service Area",
    areaHint: "Shown to Lahore customers browsing nearby",
    timingHeading: "Your Availability",
    femaleLabel: "Female service provider (خاتون کاریگر)",
    femaleSub: "Highlights you for women-only & family households across Lahore",
    femaleTag: "[Female Service Provider / خاتون کاریگر]",
    pricingHeading: "Your Service Rate (PKR)",
    photosLabel: "Portfolio & Work Samples",
    privacyTitle: "Direct Customer Discovery",
    privacyBody:
      "Your service appears in Lahore's directory so customers can message you directly (no provider bidding). Your phone stays private until you accept.",
    landmarkLabel: "Base Area or Studio Landmark (Optional)",
    landmarkPlaceholder: "e.g. Based near Gulberg III / Home visits across DHA",
    publishCta: "Publish Service Offer",
    previewBadge: "Service Offered",
  },
  job_opportunity: {
    step2Label: "Schedule & Pay",
    titleLabel: "Role / Gig Title",
    titleLabelUr: "ملازمت یا گگ کا عنوان",
    titlePlaceholder: "e.g. Part-time O-Level Math tutor or family driver",
    descLabel: "Duties, Hours & Requirements",
    descLabelUr: "ذمہ داریاں، اوقات اور شرائط",
    descPlaceholder:
      "Mention shift hours, days per week, core duties, and required experience. Never add phone numbers here.",
    areaLabel: "Work Location",
    areaHint: "Shown to local Lahore applicants nearby",
    timingHeading: "Start & Schedule",
    femaleLabel: "Female applicant preferred (خاتون)",
    femaleSub: "Highlights preference for female tutor, maid, or staff",
    femaleTag: "[Female Applicant Preferred / خاتون]",
    pricingHeading: "Pay / Compensation",
    photosLabel: "Workplace or Event Photos",
    privacyTitle: "Private Applicant Screening",
    privacyBody:
      "Local applicants send private pitches with their expected pay. Your exact address & phone unlock only when you hire.",
    landmarkLabel: "Workplace Landmark (Optional)",
    landmarkPlaceholder: "e.g. Near Model Town Link Road / Phase 6",
    publishCta: "Publish Local Gig",
    previewBadge: "Local Gig",
  },
};

export default function PostRequestScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ category?: string; type?: string; nonce?: string }>();
  const {
    colors,
    isDark,
    locale,
    user,
    appMode,
    categories,
    areas,
    features,
    showToast,
    userLocation,
    detectMyLocation,
  } = useApp();

  const initialType: ListingType =
    params.type === "service_offer" || params.type === "job_opportunity" || params.type === "service_request"
      ? params.type
      : user?.is_worker && appMode === "provider"
      ? "service_offer"
      : "service_request";

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [listingType, setListingType] = useState<ListingType>(initialType);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [userPickedCat, setUserPickedCat] = useState(false);
  const [autoDetected, setAutoDetected] = useState<DetectedCategoryResult | null>(null);
  const [areaId, setAreaId] = useState<number>(userLocation?.areaId ?? areas[0]?.id ?? 1);
  const [userPickedArea, setUserPickedArea] = useState(false);
  const [lat, setLat] = useState<string>(typeof userLocation?.lat === "number" ? userLocation.lat.toFixed(6) : "");
  const [lng, setLng] = useState<string>(typeof userLocation?.lng === "number" ? userLocation.lng.toFixed(6) : "");
  const [gpsMsg, setGpsMsg] = useState<string | null>(
    userLocation?.source === "gps" && userLocation.areaName
      ? `Auto-detected ${userLocation.areaName} via GPS`
      : null,
  );
  const [catSheetOpen, setCatSheetOpen] = useState(false);
  const [catQuery, setCatQuery] = useState("");
  const [areaSheetOpen, setAreaSheetOpen] = useState(false);
  const [areaQuery, setAreaQuery] = useState("");

  const [urgency, setUrgency] = useState<UrgencyMode>(initialType === "service_offer" ? "flexible" : "asap");
  const [userPickedUrgency, setUserPickedUrgency] = useState(false);
  const [scheduledDate, setScheduledDate] = useState<Date>(() => new Date(Date.now() + 24 * 3600 * 1000));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [femaleOnly, setFemaleOnly] = useState(false);

  const [pricingChoice, setPricingChoice] = useState<"quotes" | "offer">(
    initialType === "service_offer" ? "offer" : "quotes",
  );
  const [offerNegotiable, setOfferNegotiable] = useState(true);
  const [price, setPrice] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [photos, setPhotos] = useState<PickedImage[]>([]);

  const [landmark, setLandmark] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const draftHydratedRef = useRef(false);
  const latestCategoryParamRef = useRef<string | undefined>(params.category);
  latestCategoryParamRef.current = params.category;

  const copy = LISTING_COPY[listingType];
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
    femaleOnly: boolean;
  };
  const tabDraftsRef = useRef<Partial<Record<ListingType, TabDraft>>>({});

  const handleSelectListingType = (next: ListingType) => {
    if (next === listingType) return;
    // Save current tab's draft before switching so accidental taps never lose work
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
      femaleOnly,
    };

    const restored = tabDraftsRef.current[next];
    setListingType(next);
    setError(null);
    setShowDatePicker(false);
    setShowTimePicker(false);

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
      setFemaleOnly(restored.femaleOnly);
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
      setFemaleOnly(false);
      setAutoDetected(null);
    }
  };

  const handleClearDraft = async () => {
    await clearPostDraft();
    tabDraftsRef.current = {};
    setDraftRestored(false);
    setStep(1);
    setTitle("");
    setDescription("");
    setPrice("");
    setBudgetMin("");
    setBudgetMax("");
    setLandmark("");
    setFemaleOnly(false);
    setAutoDetected(null);
    setUserPickedCat(false);
    setUserPickedUrgency(false);
    setCategoryId(null);
    setError(null);
    showToast("Draft cleared.", "info");
  };

  useEffect(() => {
    void getPostDraft<any>()
      .then((d) => {
        if (!d) return;
        const savedTitle = typeof d.title === "string" ? d.title.trim() : "";
        const savedDesc = typeof d.description === "string" ? d.description.trim() : "";
        // Purge stray 1-2 character junk drafts (like an accidental single letter "H")
        if (savedTitle.length < 3 && savedDesc.length < 3) {
          void clearPostDraft();
          return;
        }
        if (savedTitle) setTitle(d.title);
        if (savedDesc) setDescription(d.description);
        // Never overwrite an explicit category passed via navigation params
        if (d.categoryId && !latestCategoryParamRef.current) {
          setCategoryId(Number(d.categoryId));
          setUserPickedCat(true);
        }
        if (d.areaId) setAreaId(Number(d.areaId));
        if (d.listingType && !params.type) setListingType(d.listingType);
        if (d.urgency) setUrgency(d.urgency);
        if (d.pricingChoice) setPricingChoice(d.listingType === "service_offer" ? "offer" : d.pricingChoice);
        if (d.price) setPrice(d.price);
        if (d.landmark) setLandmark(d.landmark);
        setDraftRestored(true);
      })
      .finally(() => {
        draftHydratedRef.current = true;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (categories.length === 0) return;
    if (params.category && params.category.trim().length > 0) {
      const m = categories.find((c) => c.slug === params.category);
      if (m) {
        setCategoryId(m.id);
        setUserPickedCat(true);
        setStep(1);
      }
    } else if (params.category === "" && !title.trim() && !description.trim()) {
      // Fresh "Post a Request" tap with no category filter -> leave category unselected
      setCategoryId(null);
      setUserPickedCat(false);
      setAutoDetected(null);
      setStep(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.category, params.nonce, categories]);

  useEffect(() => {
    if (params.type === "service_request" || params.type === "service_offer" || params.type === "job_opportunity") {
      handleSelectListingType(params.type);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.type, params.nonce]);

  useEffect(() => {
    if (!draftHydratedRef.current) return;
    const t = title.trim();
    const desc = description.trim();
    if (!t && !desc) {
      void clearPostDraft();
      setDraftRestored(false);
      return;
    }
    if (t.length < 3 && desc.length < 3) return;
    void savePostDraft({ title, description, categoryId, areaId, listingType, urgency, pricingChoice, price, landmark });
  }, [title, description, categoryId, areaId, listingType, urgency, pricingChoice, price, landmark]);

  useEffect(() => {
    const combined = `${title} ${description}`.trim();
    if (combined.length >= 3) {
      const res = detectSmartCategory(combined);
      setAutoDetected(res);
      if (res) {
        if (!userPickedCat && categories.some((c) => c.id === res.categoryId)) {
          setCategoryId(res.categoryId);
        }
        if (res.femaleProviderSuggested) setFemaleOnly(true);
        if (res.suggestedUrgency && !userPickedUrgency && listingType === "service_request") {
          setUrgency(res.suggestedUrgency);
        }
      }
    } else {
      setAutoDetected(null);
      if (!userPickedCat) setCategoryId(null);
    }
  }, [title, description, userPickedCat, userPickedUrgency, categories, listingType]);

  // Sync auto-detected location from AppContext when user hasn't manually overridden area
  useEffect(() => {
    if (userPickedArea || !userLocation?.areaId) return;
    setAreaId(userLocation.areaId);
    if (typeof userLocation.lat === "number" && typeof userLocation.lng === "number") {
      setLat(userLocation.lat.toFixed(6));
      setLng(userLocation.lng.toFixed(6));
    }
    if (userLocation.source === "gps" && userLocation.areaName) {
      setGpsMsg(`Auto-detected ${userLocation.areaName} via GPS`);
    }
  }, [userLocation, userPickedArea]);

  const handleUseGps = async () => {
    tapHaptic("light");
    setGpsMsg("Locating nearest Lahore neighbourhood…");
    const res = await detectNearestLahoreArea(areas);
    if (!res.ok) {
      setGpsMsg(res.error);
    } else {
      setAreaId(res.area.id);
      setUserPickedArea(true);
      setLat(res.lat.toFixed(6));
      setLng(res.lng.toFixed(6));
      setGpsMsg(`Matched ${res.area.name} via GPS (exact address stays private)`);
      void detectMyLocation({ silent: true, notify: false });
    }
  };

  const handleAddPhoto = async (source: "camera" | "library") => {
    if (photos.length >= 3) {
      showToast("Maximum 3 photos allowed.", "info");
      return;
    }
    const img = await pickAndCleanImage(source);
    if (img) setPhotos((prev) => [...prev, img]);
  };

  const validateStep1 = () => {
    setError(null);
    if (title.trim().length < 5) {
      setError("Title must be at least 5 characters.");
      return false;
    }
    if (looksLikePhone(title)) {
      setError("Do not include phone numbers in the public title.");
      return false;
    }
    if (description.trim().length < 20) {
      setError("Please add a short description (at least 20 characters).");
      return false;
    }
    if (looksLikePhone(description)) {
      setError("Do not include phone numbers in the description — contact unlocks safely after connecting.");
      return false;
    }
    if (categoryId === null || !categories.some((c) => c.id === categoryId)) {
      setError("Please select a category so nearby Lahore pros can find your request.");
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    setError(null);
    const effectiveChoice = isOffer ? "offer" : pricingChoice;
    if (effectiveChoice === "offer") {
      const n = Number(price);
      if (!n || n < 100) {
        setError(
          isOffer
            ? "Enter your service rate or starting price (minimum Rs 100)."
            : "Enter a valid PKR amount (minimum Rs 100).",
        );
        return false;
      }
    } else if (budgetMin && budgetMax && Number(budgetMin) > Number(budgetMax)) {
      setError("Minimum amount cannot exceed maximum amount.");
      return false;
    }
    return true;
  };

  const handlePublish = async () => {
    setError(null);
    if (categoryId === null || !categories.some((c) => c.id === categoryId)) {
      setStep(1);
      setError("Please select a category so nearby Lahore pros can find your request.");
      return;
    }
    if (!user) {
      showToast(
        isOffer
          ? "Register as a Provider & complete the 1-min CNIC check — your draft is saved!"
          : "Sign in with your mobile number to publish — your draft is saved!",
        "info",
      );
      router.push(
        isOffer
          ? { pathname: "/(auth)/login", params: { mode: "signup", role: "worker", next: "post" } }
          : { pathname: "/(auth)/login", params: { next: "post" } },
      );
      return;
    }
    if (isOffer && !user.is_worker) {
      showToast("Activate your Provider profile & 1-min CNIC check before listing a service.", "info");
      router.push("/worker/profile");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.set("title", title.trim());
      const trimmedDesc = description.trim();
      const hasFemaleMarker = trimmedDesc.includes("خاتون") || trimmedDesc.includes("Female ");
      const finalDesc = femaleOnly && !hasFemaleMarker ? `${copy.femaleTag} ${trimmedDesc}` : trimmedDesc;
      fd.set("description", finalDesc);
      fd.set("categoryId", String(categoryId));
      fd.set("areaId", String(areaId));
      fd.set("listingType", listingType);
      fd.set("landmark", landmark.trim());
      fd.set("addressText", landmark.trim() ? `Near ${landmark.trim()}` : "Lahore Neighborhood");
      if (lat && lng) {
        fd.set("lat", lat);
        fd.set("lng", lng);
      }

      const isAsap = urgency === "asap" || urgency === "flexible";
      fd.set("asap", isAsap ? "true" : "false");
      if (!isOffer) {
        if (urgency === "today") {
          fd.set("preferredAt", new Date(Date.now() + 4 * 3600 * 1000).toISOString());
        } else if (urgency === "tomorrow") {
          fd.set("preferredAt", new Date(Date.now() + 24 * 3600 * 1000).toISOString());
        } else if (urgency === "scheduled") {
          fd.set("preferredAt", scheduledDate.toISOString());
        }
      }

      const effectiveChoice = isOffer ? "offer" : pricingChoice;
      if (effectiveChoice === "offer") {
        fd.set("pricingModel", offerNegotiable ? "negotiable" : "fixed");
        fd.set("price", price);
        fd.set("budgetMin", price);
        fd.set("budgetMax", price);
      } else {
        fd.set("pricingModel", budgetMin || budgetMax ? "budget_range" : "quote_requested");
        if (budgetMin) fd.set("budgetMin", budgetMin);
        if (budgetMax) fd.set("budgetMax", budgetMax);
      }

      for (const p of photos) appendFileToFormData(fd, "photos", p);

      const res = await api.createJob(fd);
      await clearPostDraft();
      delete tabDraftsRef.current[listingType];
      setStep(1);
      setTitle("");
      setDescription("");
      setPrice("");
      setBudgetMin("");
      setBudgetMax("");
      setPhotos([]);
      setLandmark("");
      setCategoryId(null);
      setUserPickedCat(false);
      setAutoDetected(null);
      showToast("Published live to Lahore!");
      router.push(`/job/${res.jobId}`);
    } catch (e: any) {
      setError(e?.message || "Failed to publish listing.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCat = categoryId !== null ? categories.find((c) => c.id === categoryId) || null : null;
  const catVisual = selectedCat ? getCategoryVisual(selectedCat.slug) : null;
  const selectedArea = areas.find((a) => a.id === areaId) || areas[0];

  const filteredCategories = useMemo(() => {
    const q = catQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) => {
      const kw = CATEGORY_KEYWORDS[c.slug] || "";
      return (
        c.name.toLowerCase().includes(q) ||
        (c.name_ur && c.name_ur.toLowerCase().includes(q)) ||
        c.slug.toLowerCase().includes(q) ||
        kw.includes(q)
      );
    });
  }, [categories, catQuery]);

  const filteredAreas = useMemo(() => {
    const q = areaQuery.trim().toLowerCase();
    return q ? areas.filter((a) => a.name.toLowerCase().includes(q)) : areas;
  }, [areas, areaQuery]);

  const showFemaleToggle =
    isOffer ||
    isGig ||
    (categoryId !== null && [7, 9, 10, 11].includes(categoryId)) ||
    Boolean(autoDetected?.femaleProviderSuggested) ||
    femaleOnly;

  const scheduleCards = useMemo(() => {
    if (isOffer) {
      return [
        { id: "asap" as const, label: "Available Today", sub: "Ready for bookings", icon: "flash" as const },
        { id: "today" as const, label: "Weekdays", sub: "Regular hours", icon: "sunny" as const },
        { id: "tomorrow" as const, label: "Weekends", sub: "Sat–Sun & events", icon: "calendar-outline" as const },
        { id: "flexible" as const, label: "Flexible", sub: "By appointment", icon: "leaf-outline" as const },
      ];
    }
    if (isGig) {
      return [
        { id: "asap" as const, label: "Start Immediately", sub: "Urgent hiring", icon: "flash" as const },
        { id: "today" as const, label: "Part-Time / Shift", sub: "Few hours daily", icon: "sunny" as const },
        { id: "flexible" as const, label: "Monthly / Ongoing", sub: "Regular role", icon: "repeat" as const },
        { id: "scheduled" as const, label: "Event Date", sub: "Specific day/time", icon: "time-outline" as const },
      ];
    }
    return [
      { id: "asap" as const, label: "Urgent / ASAP", sub: "Fastest quotes", icon: "flash" as const },
      { id: "today" as const, label: "Later Today", sub: "Within hours", icon: "sunny" as const },
      { id: "tomorrow" as const, label: "Tomorrow", sub: "Next day visit", icon: "calendar-outline" as const },
      { id: "scheduled" as const, label: "Pick Date", sub: "Exact appointment", icon: "time-outline" as const },
    ];
  }, [isOffer, isGig]);

  const handlePrimaryNext = () => {
    if (step === 1) {
      if (validateStep1()) setStep(2);
    } else if (step === 2) {
      if (validateStep2()) setStep(3);
    } else {
      void handlePublish();
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Tabs.Screen
        options={{
          title: isOffer
            ? locale === "ur" ? "اپنی سروس پیش کریں" : "Offer Your Service"
            : isGig
            ? locale === "ur" ? "مقامی گگ پوسٹ کریں" : "Post a Local Gig"
            : locale === "ur" ? "درخواست پوسٹ کریں" : "Post a Request",
        }}
      />
      {/* Sleek Stepper Bar */}
      <View
        style={{
          backgroundColor: colors.surface,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          paddingHorizontal: 16,
          paddingVertical: 12,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {[
              { n: 1 as const, label: "Details" },
              { n: 2 as const, label: copy.step2Label },
              { n: 3 as const, label: "Publish" },
            ].map((s) => {
              const active = step === s.n;
              const done = step > s.n;
              return (
                <View key={s.n} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      backgroundColor: active || done ? colors.primary : colors.bgSubtle,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {done ? (
                      <Ionicons name="checkmark" size={13} color="#ffffff" />
                    ) : (
                      <Text style={{ color: active ? "#ffffff" : colors.textMuted, fontSize: 11, fontWeight: "800" }}>
                        {s.n}
                      </Text>
                    )}
                  </View>
                  <Text
                    style={{
                      color: active ? colors.text : colors.textMuted,
                      fontWeight: active ? "800" : "600",
                      fontSize: 12,
                    }}
                  >
                    {s.label}
                  </Text>
                </View>
              );
            })}
          </View>
          <Badge label={`Step ${step}/3`} tone={isOffer ? "ok" : isGig ? "info" : "violet"} />
        </View>

        <View style={{ height: 4, backgroundColor: colors.bgSubtle, borderRadius: 99, overflow: "hidden" }}>
          <View
            style={{
              width: `${(step / 3) * 100}%`,
              height: "100%",
              backgroundColor: isOffer ? colors.ok : colors.primary,
              borderRadius: 99,
            }}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 15, gap: 14, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
      >
        {error ? <Notice body={error} tone="bad" /> : null}

        {step === 1 && (
          <>
            <SegmentedControl
              value={listingType}
              onChange={handleSelectListingType}
              options={[
                { value: "service_request", label: "Need Help" },
                { value: "service_offer", label: "Offer Service" },
                { value: "job_opportunity", label: "Local Gig" },
              ]}
            />

            {/* Single Adaptive Status Banner (never stacks two banners) */}
            {isOffer && (!user || !user.is_worker) ? (
              <View
                style={{
                  backgroundColor: colors.okSoft,
                  borderColor: colors.okBorder,
                  borderWidth: 1,
                  borderRadius: RADII.sm,
                  padding: 13,
                  gap: 10,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 9 }}>
                  <Ionicons name="shield-checkmark" size={18} color={colors.ok} style={{ marginTop: 1 }} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={{ color: colors.ok, fontWeight: "800", fontSize: 13 }}>
                      Provider Account &amp; 1-Minute CNIC Check Required
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                      {!user
                        ? "Listing a service requires a Provider account & CNIC check. Your progress auto-saves — you'll verify your phone & upload your CNIC before publishing."
                        : "You're signed in as a Customer. Activate your Provider profile & 1-minute CNIC check before publishing a service offer."}
                    </Text>
                  </View>
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8 }}>
                  {draftRestored && (
                    <Button label="Clear draft" variant="ghost" size="sm" onPress={() => void handleClearDraft()} />
                  )}
                  <Button
                    label={!user ? "Register as Provider →" : "Complete CNIC Check →"}
                    variant="secondary"
                    size="sm"
                    onPress={() =>
                      router.push(
                        !user
                          ? { pathname: "/(auth)/login", params: { mode: "signup", role: "worker", next: "post" } }
                          : "/worker/profile",
                      )
                    }
                  />
                </View>
              </View>
            ) : !user ? (
              <View
                style={{
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primaryBorder,
                  borderWidth: 1,
                  borderRadius: RADII.sm,
                  padding: 12,
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
                  <Ionicons
                    name="shield-checkmark-outline"
                    size={16}
                    color={draftRestored ? colors.ok : colors.primary}
                    style={{ marginTop: 1 }}
                  />
                  <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18, flex: 1 }}>
                    {draftRestored
                      ? "Saved draft restored · Verify your phone (30 sec) when ready to publish."
                      : "No sign-up needed to start — your progress auto-saves, and you'll verify your phone (30 sec) before publishing."}
                  </Text>
                </View>
                <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
                  {draftRestored && (
                    <Button label="Clear draft" variant="ghost" size="sm" onPress={() => void handleClearDraft()} />
                  )}
                  <Button
                    label="Sign in"
                    variant="soft"
                    size="sm"
                    onPress={() => router.push({ pathname: "/(auth)/login", params: { next: "post" } })}
                  />
                </View>
              </View>
            ) : draftRestored ? (
              <View
                style={{
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primaryBorder,
                  borderWidth: 1,
                  borderRadius: RADII.sm,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 7, flex: 1 }}>
                  <Ionicons name="checkmark-circle-outline" size={16} color={colors.ok} />
                  <Text style={{ color: colors.textSecondary, fontSize: 12.5, fontWeight: "600" }}>
                    Your saved draft was restored.
                  </Text>
                </View>
                <Button label="Clear draft" variant="ghost" size="sm" onPress={() => void handleClearDraft()} />
              </View>
            ) : isOffer ? (
              <Notice
                tone="ok"
                body="Customers across Lahore discover your service directly in Explore and message you — no provider bidding."
              />
            ) : isGig ? (
              <Notice
                tone="violet"
                body="Great for hiring monthly, part-time, or event help — tutors, maids, drivers, cooks, or shop helpers."
              />
            ) : null}

            <Card>
              <FieldInput
                label={locale === "ur" ? copy.titleLabelUr : copy.titleLabel}
                value={title}
                onChangeText={setTitle}
                placeholder={
                  listingType === "service_request" && selectedCat?.slug && CATEGORY_TITLE_PLACEHOLDERS[selectedCat.slug]
                    ? CATEGORY_TITLE_PLACEHOLDERS[selectedCat.slug]
                    : copy.titlePlaceholder
                }
                maxLength={120}
              />

              <FieldInput
                label={locale === "ur" ? copy.descLabelUr : copy.descLabel}
                value={description}
                onChangeText={setDescription}
                multiline
                placeholder={copy.descPlaceholder}
                maxLength={2000}
              />
            </Card>

            {/* Smart-Matched & Searchable Category Picker Card */}
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>Category</Text>
                {autoDetected && !userPickedCat ? (
                  <Badge label="Auto-matched" tone="violet" icon="sparkles" />
                ) : null}
              </View>

              <Pressable
                onPress={() => {
                  tapHaptic("light");
                  setCatQuery("");
                  setCatSheetOpen(true);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  padding: 12,
                  borderRadius: RADII.sm + 2,
                  backgroundColor: selectedCat ? colors.primarySoft : colors.surfaceSubtle,
                  borderWidth: 1,
                  borderColor: selectedCat ? colors.primaryBorder : colors.border,
                }}
              >
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: catVisual
                      ? isDark
                        ? catVisual.bgDark
                        : catVisual.bgLight
                      : colors.primarySoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name={(catVisual?.icon || "apps-outline") as keyof typeof Ionicons.glyphMap}
                    size={20}
                    color={catVisual?.color || colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: selectedCat ? colors.text : colors.textSecondary,
                      fontWeight: "800",
                      fontSize: 14.5,
                    }}
                  >
                    {selectedCat?.name || "Select a Category"}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {selectedCat
                      ? `Tap to search or choose from ${categories.length || 16} categories`
                      : `Choose from ${categories.length || 16} services — or type above to auto-match`}
                  </Text>
                </View>
                <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 13 }}>
                  {selectedCat ? "Change" : "Choose"}
                </Text>
              </Pressable>
            </Card>

            {/* Lahore Location Selector Card */}
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>{copy.areaLabel}</Text>
                <Button label="Use GPS" icon="locate" variant="soft" size="sm" onPress={handleUseGps} />
              </View>

              <Pressable
                onPress={() => {
                  tapHaptic("light");
                  setAreaSheetOpen(true);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  padding: 13,
                  borderRadius: RADII.sm + 2,
                  backgroundColor: colors.surfaceSubtle,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 11,
                    backgroundColor: colors.primarySoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="location" size={19} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14.5 }}>
                    {selectedArea?.name || "Select Area"}, Lahore
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>{copy.areaHint}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.primary} />
              </Pressable>

              {gpsMsg ? <Notice tone="violet" body={gpsMsg} /> : null}
            </Card>
          </>
        )}

        {step === 2 && (
          <>
            {/* Tailored 2x2 Schedule / Availability Cards */}
            <Card>
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>{copy.timingHeading}</Text>
              <View style={{ gap: 9 }}>
                {[scheduleCards.slice(0, 2), scheduleCards.slice(2, 4)].map((row, rowIdx) => (
                  <View key={rowIdx} style={{ flexDirection: "row", gap: 9 }}>
                    {row.map((u) => {
                      const active = urgency === u.id;
                      return (
                        <Pressable
                          key={u.id}
                          onPress={() => {
                            tapHaptic("selection");
                            setUrgency(u.id);
                            setUserPickedUrgency(true);
                          }}
                          style={{
                            flex: 1,
                            padding: 13,
                            borderRadius: RADII.sm + 2,
                            backgroundColor: active ? colors.primarySoft : colors.surfaceSubtle,
                            borderWidth: 1.5,
                            borderColor: active ? colors.primary : colors.border,
                            gap: 4,
                          }}
                        >
                          <Ionicons name={u.icon} size={20} color={active ? colors.primary : colors.textMuted} />
                          <Text style={{ color: active ? colors.primary : colors.text, fontWeight: "800", fontSize: 14 }}>
                            {u.label}
                          </Text>
                          <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{u.sub}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}

                {!isOffer && !isGig && (
                  <Chip
                    label="Flexible — Any day this week"
                    icon="leaf-outline"
                    active={urgency === "flexible"}
                    onPress={() => {
                      setUrgency("flexible");
                      setUserPickedUrgency(true);
                    }}
                  />
                )}
              </View>

              {!isOffer && urgency === "scheduled" && (
                <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                  <Button
                    label={`Date: ${scheduledDate.toLocaleDateString()}`}
                    icon="calendar-outline"
                    variant="secondary"
                    size="sm"
                    onPress={() => {
                      setShowTimePicker(false);
                      setShowDatePicker((v) => !v);
                    }}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label={`Time: ${scheduledDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`}
                    icon="time-outline"
                    variant="secondary"
                    size="sm"
                    onPress={() => {
                      setShowDatePicker(false);
                      setShowTimePicker((v) => !v);
                    }}
                    style={{ flex: 1 }}
                  />
                </View>
              )}

              {!isOffer && showDatePicker && (
                <View
                  style={
                    Platform.OS === "ios"
                      ? {
                          backgroundColor: colors.surfaceSubtle,
                          borderRadius: RADII.md,
                          borderWidth: 1,
                          borderColor: colors.border,
                          paddingTop: 6,
                          paddingBottom: 10,
                          paddingHorizontal: 10,
                          gap: 6,
                        }
                      : undefined
                  }
                >
                  <DateTimePicker
                    value={scheduledDate}
                    mode="date"
                    display={Platform.OS === "ios" ? "spinner" : "default"}
                    themeVariant={isDark ? "dark" : "light"}
                    minimumDate={new Date()}
                    onChange={(ev, d) => {
                      if (Platform.OS !== "ios") {
                        setShowDatePicker(false);
                        if (ev.type === "set" && d) setScheduledDate(d);
                      } else if (d) {
                        setScheduledDate(d);
                      }
                    }}
                  />
                  {Platform.OS === "ios" && (
                    <Button label="Done" size="sm" variant="soft" onPress={() => setShowDatePicker(false)} />
                  )}
                </View>
              )}
              {!isOffer && showTimePicker && (
                <View
                  style={
                    Platform.OS === "ios"
                      ? {
                          backgroundColor: colors.surfaceSubtle,
                          borderRadius: RADII.md,
                          borderWidth: 1,
                          borderColor: colors.border,
                          paddingTop: 6,
                          paddingBottom: 10,
                          paddingHorizontal: 10,
                          gap: 6,
                        }
                      : undefined
                  }
                >
                  <DateTimePicker
                    value={scheduledDate}
                    mode="time"
                    display={Platform.OS === "ios" ? "spinner" : "default"}
                    themeVariant={isDark ? "dark" : "light"}
                    onChange={(ev, d) => {
                      if (Platform.OS !== "ios") {
                        setShowTimePicker(false);
                        if (ev.type === "set" && d) setScheduledDate(d);
                      } else if (d) {
                        setScheduledDate(d);
                      }
                    }}
                  />
                  {Platform.OS === "ios" && (
                    <Button label="Done" size="sm" variant="soft" onPress={() => setShowTimePicker(false)} />
                  )}
                </View>
              )}

              {showFemaleToggle && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingTop: 10,
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                    gap: 10,
                  }}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>{copy.femaleLabel}</Text>
                    <Text style={{ color: colors.textMuted, fontSize: 12 }}>{copy.femaleSub}</Text>
                  </View>
                  <Switch
                    value={femaleOnly}
                    onValueChange={setFemaleOnly}
                    trackColor={{ true: colors.primary, false: colors.borderStrong }}
                  />
                </View>
              )}
            </Card>

            {/* Tailored Pricing / Rate / Compensation Card */}
            <Card>
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>{copy.pricingHeading}</Text>

              {isOffer ? (
                <View style={{ gap: 10 }}>
                  <FieldInput
                    label={offerNegotiable ? "Starting Price (PKR)" : "Fixed Service Rate (PKR)"}
                    prefix="Rs"
                    value={price}
                    onChangeText={(t) => setPrice(t.replace(/\D/g, ""))}
                    keyboardType="number-pad"
                    placeholder="2500"
                  />
                  <SegmentedControl
                    value={offerNegotiable ? "negotiable" : "fixed"}
                    onChange={(v) => setOfferNegotiable(v === "negotiable")}
                    options={[
                      { value: "negotiable", label: "Starting From / Negotiable" },
                      { value: "fixed", label: "Fixed Rate" },
                    ]}
                  />
                </View>
              ) : (
                <>
                  <View style={{ flexDirection: "row", gap: 9 }}>
                    <Pressable
                      onPress={() => {
                        tapHaptic("selection");
                        setPricingChoice("quotes");
                      }}
                      style={{
                        flex: 1,
                        padding: 13,
                        borderRadius: RADII.sm + 2,
                        backgroundColor: pricingChoice === "quotes" ? colors.primarySoft : colors.surfaceSubtle,
                        borderWidth: 1.5,
                        borderColor: pricingChoice === "quotes" ? colors.primary : colors.border,
                        gap: 4,
                      }}
                    >
                      <Ionicons
                        name="pricetags"
                        size={20}
                        color={pricingChoice === "quotes" ? colors.primary : colors.textMuted}
                      />
                      <Text
                        style={{
                          color: pricingChoice === "quotes" ? colors.primary : colors.text,
                          fontWeight: "800",
                          fontSize: 14,
                        }}
                      >
                        {isGig ? "Ask Expected Pay" : "Compare Quotes"}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                        {isGig ? "Applicants share rates" : "Providers send bids"}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => {
                        tapHaptic("selection");
                        setPricingChoice("offer");
                      }}
                      style={{
                        flex: 1,
                        padding: 13,
                        borderRadius: RADII.sm + 2,
                        backgroundColor: pricingChoice === "offer" ? colors.primarySoft : colors.surfaceSubtle,
                        borderWidth: 1.5,
                        borderColor: pricingChoice === "offer" ? colors.primary : colors.border,
                        gap: 4,
                      }}
                    >
                      <Ionicons
                        name="cash"
                        size={20}
                        color={pricingChoice === "offer" ? colors.primary : colors.textMuted}
                      />
                      <Text
                        style={{
                          color: pricingChoice === "offer" ? colors.primary : colors.text,
                          fontWeight: "800",
                          fontSize: 14,
                        }}
                      >
                        {isGig ? "Set Pay / Salary" : "Name My Price"}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                        {isGig ? "State offered PKR" : "Set a PKR offer"}
                      </Text>
                    </Pressable>
                  </View>

                  {pricingChoice === "offer" ? (
                    <View style={{ gap: 10 }}>
                      <FieldInput
                        label={isGig ? "Offered Pay / Salary (PKR)" : "Your Offered Price (PKR)"}
                        prefix="Rs"
                        value={price}
                        onChangeText={(t) => setPrice(t.replace(/\D/g, ""))}
                        keyboardType="number-pad"
                        placeholder={isGig ? "25000" : "2500"}
                      />
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                        <Text style={{ color: colors.textSecondary, fontSize: 13.5, fontWeight: "600" }}>
                          Open to counter-offers (Negotiable)
                        </Text>
                        <Switch
                          value={offerNegotiable}
                          onValueChange={setOfferNegotiable}
                          trackColor={{ true: colors.primary, false: colors.borderStrong }}
                        />
                      </View>
                    </View>
                  ) : (
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <View style={{ flex: 1 }}>
                        <FieldInput
                          label={isGig ? "Min Pay (Optional)" : "Min Budget (Optional)"}
                          prefix="Rs"
                          value={budgetMin}
                          onChangeText={(t) => setBudgetMin(t.replace(/\D/g, ""))}
                          keyboardType="number-pad"
                          placeholder={isGig ? "15000" : "1500"}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <FieldInput
                          label={isGig ? "Max Pay (Optional)" : "Max Budget (Optional)"}
                          prefix="Rs"
                          value={budgetMax}
                          onChangeText={(t) => setBudgetMax(t.replace(/\D/g, ""))}
                          keyboardType="number-pad"
                          placeholder={isGig ? "30000" : "4000"}
                        />
                      </View>
                    </View>
                  )}
                </>
              )}
            </Card>

            {/* Sleek Photo Upload Strip */}
            {features.photoUploadsEnabled && (
              <Card>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14.5 }}>
                    {copy.photosLabel} ({photos.length}/3)
                  </Text>
                  <Badge label="EXIF Stripped" tone="ok" icon="shield-checkmark" />
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingTop: 4 }}>
                  <Pressable
                    onPress={() => handleAddPhoto("camera")}
                    style={{
                      width: 84,
                      height: 84,
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderStyle: "dashed",
                      borderColor: colors.primaryBorder,
                      backgroundColor: colors.primarySoft,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 4,
                    }}
                  >
                    <Ionicons name="camera" size={22} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontSize: 11.5, fontWeight: "700" }}>Camera</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleAddPhoto("library")}
                    style={{
                      width: 84,
                      height: 84,
                      borderRadius: 14,
                      borderWidth: 1.5,
                      borderStyle: "dashed",
                      borderColor: colors.borderStrong,
                      backgroundColor: colors.surfaceSubtle,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 4,
                    }}
                  >
                    <Ionicons name="images" size={22} color={colors.textSecondary} />
                    <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: "700" }}>Gallery</Text>
                  </Pressable>
                  {photos.map((p, idx) => (
                    <View key={p.uri} style={{ position: "relative" }}>
                      <Image source={{ uri: p.uri }} style={{ width: 84, height: 84, borderRadius: 14 }} contentFit="cover" />
                      <Pressable
                        onPress={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                        style={{
                          position: "absolute",
                          top: -6,
                          right: -6,
                          width: 24,
                          height: 24,
                          borderRadius: 12,
                          backgroundColor: colors.bad,
                          alignItems: "center",
                          justifyContent: "center",
                          borderWidth: 2,
                          borderColor: colors.surface,
                        }}
                      >
                        <Ionicons name="close" size={14} color="#ffffff" />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              </Card>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <Notice tone="ok" title={copy.privacyTitle} body={copy.privacyBody} />

            <Card>
              <FieldInput
                label={copy.landmarkLabel}
                leadingIcon="navigate-outline"
                value={landmark}
                onChangeText={setLandmark}
                placeholder={copy.landmarkPlaceholder}
                maxLength={120}
              />
            </Card>

            {/* Preview Card */}
            <Card variant="tinted">
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    backgroundColor: catVisual
                      ? isDark
                        ? catVisual.bgDark
                        : catVisual.bgLight
                      : colors.primarySoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name={(catVisual?.icon || "apps-outline") as keyof typeof Ionicons.glyphMap}
                    size={17}
                    color={catVisual?.color || colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: isOffer ? colors.ok : colors.primary, fontWeight: "800", fontSize: 12 }}>
                    LIVE PREVIEW · {copy.previewBadge.toUpperCase()}
                  </Text>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15.5 }}>{title}</Text>
                </View>
              </View>
              <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 19 }}>{description}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <Badge label={selectedCat?.name || "Service"} tone="violet" />
                <Badge label={`${selectedArea?.name || "Lahore"}, Lahore`} icon="location" />
                <Badge
                  label={
                    (isOffer || pricingChoice === "offer") && price
                      ? `${formatPkr(Number(price))}${offerNegotiable ? " · Neg" : ""}`
                      : isGig
                      ? "Open to Expected Pay"
                      : "Comparing Quotes"
                  }
                  tone="ok"
                />
                {femaleOnly ? (
                  <Badge label={isOffer ? "Female Provider" : "Female Preferred"} tone="violet" />
                ) : null}
              </View>
            </Card>
          </>
        )}
      </ScrollView>

      {/* Sticky Bottom Action Bar (elevated cleanly above the floating dock) */}
      <View
        style={[
          {
            flexDirection: "row",
            gap: 10,
            paddingHorizontal: 15,
            paddingTop: 12,
            paddingBottom: Math.max(insets.bottom, 10) + 84,
            backgroundColor: colors.surface,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          },
          getShadow("md", isDark),
        ]}
      >
        {step > 1 && (
          <Button
            label="Back"
            variant="secondary"
            onPress={() => setStep((s) => (s === 3 ? 2 : 1))}
            style={{ flex: 1 }}
          />
        )}
        <Button
          label={
            step === 1
              ? `Continue to ${copy.step2Label} →`
              : step === 2
              ? "Review & Publish →"
              : user
              ? copy.publishCta
              : "Sign In & Publish"
          }
          loading={submitting}
          onPress={handlePrimaryNext}
          style={{ flex: 2 }}
        />
      </View>

      {/* Searchable Category Picker Sheet */}
      <BottomSheetModal visible={catSheetOpen} title="Choose a Category" onClose={() => setCatSheetOpen(false)}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: RADII.sm,
            paddingHorizontal: 12,
            height: 44,
            gap: 8,
          }}
        >
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            value={catQuery}
            onChangeText={setCatQuery}
            placeholder="Search e.g. home, tutor, paint, AC, darzi..."
            placeholderTextColor={colors.placeholder}
            style={{ flex: 1, color: colors.text, fontSize: 14 }}
          />
          {catQuery.length > 0 && (
            <Pressable onPress={() => setCatQuery("")} hitSlop={8}>
              <Ionicons name="close-circle" size={17} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
        <View style={{ gap: 8 }}>
          {filteredCategories.length === 0 ? (
            <Text style={{ color: colors.textMuted, fontSize: 13.5, textAlign: "center", paddingVertical: 16 }}>
              No matching category — try "home", "repair", "salon", or "tutor".
            </Text>
          ) : (
            filteredCategories.map((c) => {
              const v = getCategoryVisual(c.slug);
              const active = categoryId === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    tapHaptic("selection");
                    setCategoryId(c.id);
                    setUserPickedCat(true);
                    setCatSheetOpen(false);
                  }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    padding: 11,
                    borderRadius: RADII.sm,
                    backgroundColor: active ? colors.primarySoft : colors.surface,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                  }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 11,
                      backgroundColor: isDark ? v.bgDark : v.bgLight,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons name={v.icon as keyof typeof Ionicons.glyphMap} size={18} color={v.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>{c.name}</Text>
                    {c.name_ur ? <Text style={{ color: colors.textMuted, fontSize: 12 }}>{c.name_ur}</Text> : null}
                  </View>
                  {active && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
                </Pressable>
              );
            })
          )}
        </View>
      </BottomSheetModal>

      {/* Area Picker Sheet */}
      <BottomSheetModal visible={areaSheetOpen} title="Choose Lahore Neighbourhood" onClose={() => setAreaSheetOpen(false)}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: RADII.sm,
            paddingHorizontal: 12,
            height: 44,
            gap: 8,
          }}
        >
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            value={areaQuery}
            onChangeText={setAreaQuery}
            placeholder="Search Gulberg, DHA, Model Town..."
            placeholderTextColor={colors.placeholder}
            style={{ flex: 1, color: colors.text, fontSize: 14 }}
          />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {filteredAreas.map((a) => (
            <Chip
              key={a.id}
              label={a.name}
              active={areaId === a.id}
              onPress={() => {
                setAreaId(a.id);
                setUserPickedArea(true);
                setAreaSheetOpen(false);
              }}
            />
          ))}
        </View>
      </BottomSheetModal>
    </KeyboardAvoidingView>
  );
}
