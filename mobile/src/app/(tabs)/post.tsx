import React, { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import {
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

type UrgencyMode = "asap" | "today" | "tomorrow" | "scheduled" | "flexible";

const QUICK_PROMPTS = [
  { label: "Bridal mehndi in DHA", title: "Need bridal mehndi artist at home in DHA", desc: "Looking for an experienced female mehndi artist for bridal and 2 family members this weekend." },
  { label: "Ladies darzi", title: "Ladies darzi for 3 unstitched lawn suits", desc: "Need clean stitching for 3 summer suits with neat finishing and pickup/drop option if available." },
  { label: "AC service today", title: "1.5 ton inverter AC service & gas check", desc: "Cooling has dropped in bedroom split AC. Need thorough wash and gas pressure check today." },
  { label: "Home tutor", title: "O-Level Maths & Physics home tutor needed", desc: "Need an experienced tutor 5 days a week in the evening for O-Level exam preparation." },
];

export default function PostRequestScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ category?: string }>();
  const { colors, isDark, locale, user, categories, areas, features, showToast, userLocation, detectMyLocation } = useApp();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [listingType, setListingType] = useState<"service_request" | "service_offer" | "job_opportunity">("service_request");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState<number>(categories[0]?.id ?? 9);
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
  const [areaSheetOpen, setAreaSheetOpen] = useState(false);
  const [areaQuery, setAreaQuery] = useState("");

  const [urgency, setUrgency] = useState<UrgencyMode>("asap");
  const [userPickedUrgency, setUserPickedUrgency] = useState(false);
  const [scheduledDate, setScheduledDate] = useState<Date>(() => new Date(Date.now() + 24 * 3600 * 1000));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [femaleOnly, setFemaleOnly] = useState(false);

  const [pricingChoice, setPricingChoice] = useState<"quotes" | "offer">("quotes");
  const [offerNegotiable, setOfferNegotiable] = useState(true);
  const [price, setPrice] = useState("");
  const [budgetMin, setBudgetMin] = useState("");
  const [budgetMax, setBudgetMax] = useState("");
  const [photos, setPhotos] = useState<PickedImage[]>([]);

  const [landmark, setLandmark] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void getPostDraft<any>().then((d) => {
      if (!d) return;
      if (d.title) setTitle(d.title);
      if (d.description) setDescription(d.description);
      if (d.categoryId) {
        setCategoryId(Number(d.categoryId));
        setUserPickedCat(true);
      }
      if (d.areaId) setAreaId(Number(d.areaId));
      if (d.listingType) setListingType(d.listingType);
      if (d.urgency) setUrgency(d.urgency);
      if (d.pricingChoice) setPricingChoice(d.pricingChoice);
      if (d.price) setPrice(d.price);
      if (d.landmark) setLandmark(d.landmark);
    });
  }, []);

  useEffect(() => {
    if (params.category && categories.length > 0) {
      const m = categories.find((c) => c.slug === params.category);
      if (m) {
        setCategoryId(m.id);
        setUserPickedCat(true);
      }
    }
  }, [params.category, categories]);

  useEffect(() => {
    if (!title && !description) return;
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
        if (res.suggestedUrgency && !userPickedUrgency) setUrgency(res.suggestedUrgency);
      }
    } else {
      setAutoDetected(null);
    }
  }, [title, description, userPickedCat, userPickedUrgency, categories]);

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
      setError("Do not include phone numbers in the description — contact unlocks only when you hire.");
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    setError(null);
    if (pricingChoice === "offer") {
      const n = Number(price);
      if (!n || n < 100) {
        setError("Enter a valid PKR amount (minimum Rs 100).");
        return false;
      }
    }
    return true;
  };

  const handlePublish = async () => {
    setError(null);
    if (!user) {
      showToast("Sign in with your mobile number to publish — your draft is saved!", "info");
      router.push("/(auth)/login");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.set("title", title.trim());
      const finalDesc =
        femaleOnly && !description.includes("Female Provider")
          ? `[Female Provider Requested / خاتون کاریگر] ${description.trim()}`
          : description.trim();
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
      if (urgency === "today") {
        fd.set("preferredAt", new Date(Date.now() + 4 * 3600 * 1000).toISOString());
      } else if (urgency === "tomorrow") {
        fd.set("preferredAt", new Date(Date.now() + 24 * 3600 * 1000).toISOString());
      } else if (urgency === "scheduled") {
        fd.set("preferredAt", scheduledDate.toISOString());
      }

      if (pricingChoice === "offer") {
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
      setStep(1);
      setTitle("");
      setDescription("");
      setPhotos([]);
      setLandmark("");
      showToast("Published live to Lahore!");
      router.push(`/job/${res.jobId}`);
    } catch (e: any) {
      setError(e?.message || "Failed to publish request.");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedCat = categories.find((c) => c.id === categoryId) || categories[0];
  const catVisual = getCategoryVisual(selectedCat?.slug || "");
  const selectedArea = areas.find((a) => a.id === areaId) || areas[0];
  const filteredAreas = useMemo(() => {
    const q = areaQuery.trim().toLowerCase();
    return q ? areas.filter((a) => a.name.toLowerCase().includes(q)) : areas;
  }, [areas, areaQuery]);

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
              { n: 2 as const, label: "Timing & Price" },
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
          <Badge label="Step 1–3" tone="violet" />
        </View>

        <View style={{ height: 4, backgroundColor: colors.bgSubtle, borderRadius: 99, overflow: "hidden" }}>
          <View style={{ width: `${(step / 3) * 100}%`, height: "100%", backgroundColor: colors.primary, borderRadius: 99 }} />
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
              onChange={setListingType}
              options={[
                { value: "service_request", label: "Need Help" },
                { value: "service_offer", label: "Offer Service" },
                { value: "job_opportunity", label: "Local Gig" },
              ]}
            />

            <Card>
              <FieldInput
                label={locale === "ur" ? "آپ کو کس چیز میں مدد چاہیے؟" : "What do you need help with?"}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Bridal mehndi artist in DHA or AC service"
                maxLength={120}
              />

              {/* One-tap quick Lahore prompt starters */}
              {!title && (
                <View style={{ gap: 6 }}>
                  <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: "700" }}>
                    QUICK IDEAS — TAP TO PREFILL
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
                    {QUICK_PROMPTS.map((p) => (
                      <Chip
                        key={p.label}
                        label={p.label}
                        icon="sparkles-outline"
                        onPress={() => {
                          setTitle(p.title);
                          setDescription(p.desc);
                        }}
                      />
                    ))}
                  </ScrollView>
                </View>
              )}

              <FieldInput
                label={locale === "ur" ? "تفصیل لکھیں" : "Describe the work"}
                value={description}
                onChangeText={setDescription}
                multiline
                placeholder="Write in English, Roman Urdu, or اردو — include quantity, room, timing, or any preferences. Never add phone numbers here."
                maxLength={2000}
              />
            </Card>

            {/* Sleek Smart-Matched Category Picker Card */}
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
                  setCatSheetOpen(true);
                }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  padding: 12,
                  borderRadius: RADII.sm + 2,
                  backgroundColor: colors.primarySoft,
                  borderWidth: 1,
                  borderColor: colors.primaryBorder,
                }}
              >
                <View
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 12,
                    backgroundColor: isDark ? catVisual.bgDark : catVisual.bgLight,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name={catVisual.icon as keyof typeof Ionicons.glyphMap} size={20} color={catVisual.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14.5 }}>
                    {selectedCat?.name || "Select Category"}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    Tap to switch from all {categories.length || 16} categories
                  </Text>
                </View>
                <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 13 }}>Change</Text>
              </Pressable>
            </Card>

            {/* Sleek Lahore Location Selector Card */}
            <Card>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>Lahore Neighbourhood</Text>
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
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    Nearby providers in Lahore will be notified first
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.primary} />
              </Pressable>

              {gpsMsg ? <Notice tone="violet" body={gpsMsg} /> : null}
            </Card>
          </>
        )}

        {step === 2 && (
          <>
            {/* 2x2 Visual Schedule Cards */}
            <Card>
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>When do you need this?</Text>
              <View style={{ gap: 9 }}>
                <View style={{ flexDirection: "row", gap: 9 }}>
                  {(
                    [
                      { id: "asap", label: "Urgent / ASAP", sub: "Fastest quotes", icon: "flash" },
                      { id: "today", label: "Later Today", sub: "Within hours", icon: "sunny" },
                    ] as const
                  ).map((u) => {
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
                <View style={{ flexDirection: "row", gap: 9 }}>
                  {(
                    [
                      { id: "tomorrow", label: "Tomorrow", sub: "Next day visit", icon: "calendar-outline" },
                      { id: "scheduled", label: "Pick Date", sub: "Exact appointment", icon: "time-outline" },
                    ] as const
                  ).map((u) => {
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
                <Chip
                  label="Flexible — Any day this week"
                  icon="leaf-outline"
                  active={urgency === "flexible"}
                  onPress={() => {
                    setUrgency("flexible");
                    setUserPickedUrgency(true);
                  }}
                />
              </View>

              {urgency === "scheduled" && (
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

              {showDatePicker && (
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
              {showTimePicker && (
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
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>
                    Female provider preferred (خاتون کاریگر)
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    Helpful for home salon, mehndi, ladies darzi, or maids
                  </Text>
                </View>
                <Switch
                  value={femaleOnly}
                  onValueChange={setFemaleOnly}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              </View>
            </Card>

            {/* 2 Visual Pricing Mode Cards */}
            <Card>
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>How would you like to price it?</Text>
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
                  <Ionicons name="pricetags" size={20} color={pricingChoice === "quotes" ? colors.primary : colors.textMuted} />
                  <Text style={{ color: pricingChoice === "quotes" ? colors.primary : colors.text, fontWeight: "800", fontSize: 14 }}>
                    Compare Quotes
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>Providers send bids</Text>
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
                  <Ionicons name="cash" size={20} color={pricingChoice === "offer" ? colors.primary : colors.textMuted} />
                  <Text style={{ color: pricingChoice === "offer" ? colors.primary : colors.text, fontWeight: "800", fontSize: 14 }}>
                    Name My Price
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>Set a PKR offer</Text>
                </Pressable>
              </View>

              {pricingChoice === "offer" ? (
                <View style={{ gap: 10 }}>
                  <FieldInput
                    label="Your Offered Price (PKR)"
                    prefix="Rs"
                    value={price}
                    onChangeText={(t) => setPrice(t.replace(/\D/g, ""))}
                    keyboardType="number-pad"
                    placeholder="2500"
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
                      label="Min Budget (Optional)"
                      prefix="Rs"
                      value={budgetMin}
                      onChangeText={(t) => setBudgetMin(t.replace(/\D/g, ""))}
                      keyboardType="number-pad"
                      placeholder="1500"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FieldInput
                      label="Max Budget (Optional)"
                      prefix="Rs"
                      value={budgetMax}
                      onChangeText={(t) => setBudgetMax(t.replace(/\D/g, ""))}
                      keyboardType="number-pad"
                      placeholder="4000"
                    />
                  </View>
                </View>
              )}
            </Card>

            {/* Sleek Photo Upload Strip */}
            {features.photoUploadsEnabled && (
              <Card>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14.5 }}>
                    Reference Photos ({photos.length}/3)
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
            <Notice
              tone="ok"
              title="Privacy-First Lahore Matching"
              body="Only your neighbourhood (e.g. Gulberg) is shown publicly. Your exact address & phone stay locked until you accept a provider's quote."
            />

            <Card>
              <FieldInput
                label="Nearby Landmark (Optional)"
                leadingIcon="navigate-outline"
                value={landmark}
                onChangeText={setLandmark}
                placeholder="e.g. Near Liberty Market / Phase 5 Main Blvd"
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
                    backgroundColor: isDark ? catVisual.bgDark : catVisual.bgLight,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name={catVisual.icon as keyof typeof Ionicons.glyphMap} size={17} color={catVisual.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 12 }}>LIVE PREVIEW</Text>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15.5 }}>{title}</Text>
                </View>
              </View>
              <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 19 }}>{description}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                <Badge label={selectedCat?.name || "Service"} tone="violet" />
                <Badge label={`${selectedArea?.name || "Lahore"}, Lahore`} icon="location" />
                <Badge
                  label={pricingChoice === "offer" && price ? formatPkr(Number(price)) : "Comparing Quotes"}
                  tone="ok"
                />
                {femaleOnly ? <Badge label="Female Preferred" tone="violet" /> : null}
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
              ? "Continue to Timing →"
              : step === 2
              ? "Review & Publish →"
              : user
              ? "Publish Request"
              : "Sign In & Publish"
          }
          loading={submitting}
          onPress={handlePrimaryNext}
          style={{ flex: 2 }}
        />
      </View>

      {/* Category Picker Sheet */}
      <BottomSheetModal visible={catSheetOpen} title="Choose a Category" onClose={() => setCatSheetOpen(false)}>
        <View style={{ gap: 8 }}>
          {categories.map((c) => {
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
          })}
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
