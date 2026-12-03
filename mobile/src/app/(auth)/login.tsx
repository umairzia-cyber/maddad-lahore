import React, { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { api, API_BASE_URL } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { getPostDraft } from "@/storage/secure";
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
import { detectNearestThreeAreaIds } from "@/utils/location";
import { appendFileToFormData, pickAndCleanImage, type PickedImage } from "@/utils/media";
import { getCategoryVisual, getShadow, RADII } from "@/theme/tokens";

export default function AuthScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; role?: string; next?: string }>();
  const insets = useSafeAreaInsets();
  const {
    colors,
    isDark,
    locale,
    categories,
    areas,
    demoAccounts,
    settings,
    userLocation,
    signInWithToken,
    refreshBootstrap,
    markWelcomeSeen,
    showToast,
  } = useApp();

  const defaultAreaId =
    userLocation?.areaId ??
    areas.find((a) => a.name.toLowerCase() === "gulberg")?.id ??
    areas[0]?.id ??
    2;

  const [mode, setMode] = useState<"signin" | "signup">(params.mode === "signin" ? "signin" : "signup");
  const [role, setRole] = useState<"customer" | "worker">(params.role === "worker" ? "worker" : "customer");
  const [channel, setChannel] = useState<"whatsapp" | "sms">("whatsapp");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [selectedCats, setSelectedCats] = useState<number[]>([categories[0]?.id ?? 9]);
  const [selectedAreas, setSelectedAreas] = useState<number[]>([defaultAreaId]);
  const [catSheetOpen, setCatSheetOpen] = useState(false);
  const [areaSheetOpen, setAreaSheetOpen] = useState(false);
  const [showDemos, setShowDemos] = useState(false);

  const [otpSent, setOtpSent] = useState(false);
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);

  // Step 2 for newly registered Service Providers: Immediate CNIC + Live Selfie onboarding
  const [identityStep, setIdentityStep] = useState(false);
  const [cnicFront, setCnicFront] = useState<PickedImage | null>(null);
  const [cnicBack, setCnicBack] = useState<PickedImage | null>(null);
  const [cnicSelfie, setCnicSelfie] = useState<PickedImage | null>(null);
  const [hideAvatarPublicly, setHideAvatarPublicly] = useState(false);

  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const otpInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (params.mode === "signin" || params.mode === "signup") setMode(params.mode);
    if (params.role === "worker" || params.role === "customer") setRole(params.role);
  }, [params.mode, params.role]);

  // Keep selectedAreas valid once live DB areas hydrate (DB IDs run 2..21)
  useEffect(() => {
    if (areas.length === 0) return;
    const validIds = new Set(areas.map((a) => a.id));
    setSelectedAreas((prev) => {
      const kept = prev.filter((id) => validIds.has(id));
      if (kept.length > 0) return prev;
      const fallback =
        userLocation?.areaId && validIds.has(userLocation.areaId)
          ? userLocation.areaId
          : areas.find((a) => a.name.toLowerCase() === "gulberg")?.id ?? areas[0].id;
      return [fallback];
    });
  }, [areas, userLocation?.areaId]);

  const handleDismiss = useCallback(() => {
    tapHaptic("light");
    if (identityStep) {
      router.replace("/(tabs)");
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  }, [identityStep, router]);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (identityStep || !router.canGoBack()) {
        handleDismiss();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [handleDismiss, identityStep, router]);

  const toggleCat = (id: number) =>
    setSelectedCats((prev) => (prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]));

  const toggleArea = (id: number) =>
    setSelectedAreas((prev) => (prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]));

  const handleAutoPickAreas = async () => {
    setLocating(true);
    const res = await detectNearestThreeAreaIds(areas);
    setLocating(false);
    if ("error" in res) {
      showToast(res.error, "info");
    } else {
      setSelectedAreas(res);
      showToast(locale === "ur" ? "قریبی 3 علاقے منتخب ہو گئے!" : "Selected your 3 nearest Lahore areas!");
    }
  };

  const handleSendOtp = async () => {
    setError(null);
    if (mode === "signup" && name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!phone.trim()) {
      setError("Enter a Pakistani mobile number (e.g. 0300 1234567).");
      return;
    }
    setBusy(true);
    try {
      const res = await api.requestOtp(phone.trim(), channel);
      setOtpSent(true);
      setDevCode(res.devCode);
      showToast(res.message);
      setTimeout(() => otpInputRef.current?.focus(), 200);
    } catch (e: any) {
      setError(e?.message || "Failed to send verification code.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async () => {
    setError(null);
    if (code.trim().length !== 6) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    setBusy(true);
    try {
      const res = await api.verifyOtp({
        phone: phone.trim(),
        code: code.trim(),
        ...(mode === "signup"
          ? {
              name: name.trim(),
              role,
              categoryIds: role === "worker" ? selectedCats : undefined,
              areaIds: role === "worker" ? selectedAreas : undefined,
            }
          : {}),
      });
      await markWelcomeSeen();
      await signInWithToken(res.token, res.user);

      // Immediately guide brand-new Service Providers into CNIC + Live Selfie onboarding
      if (mode === "signup" && role === "worker") {
        setIdentityStep(true);
        showToast("Account created! Complete your 1-minute CNIC check to start quoting.");
        return;
      }

      showToast(mode === "signup" ? "Welcome to Madadgaar Lahore!" : "Signed in!");
      const savedDraft = await getPostDraft<{ title?: string; description?: string }>().catch(() => null);
      const hasDraft = Boolean(
        (savedDraft?.title && savedDraft.title.trim().length >= 3) ||
          (savedDraft?.description && savedDraft.description.trim().length >= 3),
      );
      if (params.next === "post" || hasDraft) {
        router.replace("/(tabs)/post");
      } else {
        router.replace("/(tabs)");
      }
    } catch (e: any) {
      setError(e?.message || "Verification failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitOnboardingIdentity = async () => {
    setError(null);
    if (!cnicFront || !cnicBack) {
      setError("Please add both CNIC Front and CNIC Back photos first.");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      appendFileToFormData(fd, "cnic_front", cnicFront);
      appendFileToFormData(fd, "cnic_back", cnicBack);
      if (cnicSelfie) appendFileToFormData(fd, "selfie_with_cnic", cnicSelfie);
      const res = await api.submitIdentity(fd);

      if (hideAvatarPublicly) {
        await api
          .saveWorkerProfile({
            displayName: name.trim(),
            bio: "",
            experienceYears: 0,
            categoryIds: selectedCats,
            areaIds: selectedAreas,
            acceptingBids: true,
            pauseMode: "active",
            hideAvatarPublicly: true,
          })
          .catch(() => undefined);
      }

      await refreshBootstrap();
      showToast(res.message || "CNIC submitted — you can now quote on nearby Lahore jobs!");
      router.replace("/(tabs)/activity");
    } catch (e: any) {
      setError(e?.message || "Could not submit identity documents.");
    } finally {
      setBusy(false);
    }
  };

  const handleDemoLogin = async (demoPhone: string) => {
    setBusy(true);
    try {
      const res = await api.demoLogin(demoPhone);
      await markWelcomeSeen();
      await signInWithToken(res.token, res.user);
      showToast(`Signed in as ${res.user.display_name || demoPhone}`);
      router.replace("/(tabs)");
    } catch (e: any) {
      setError(e?.message || "Demo sign-in unavailable.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 20) + 36 }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Royal Violet Branded Hero Header */}
        <LinearGradient
          colors={colors.gradientHero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            paddingTop: Math.max(insets.top, 16) + 8,
            paddingBottom: 32,
            paddingHorizontal: 20,
            borderBottomLeftRadius: 28,
            borderBottomRightRadius: 28,
            gap: 12,
          }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 15,
                overflow: "hidden",
                borderWidth: 1.5,
                borderColor: "rgba(255,255,255,0.32)",
              }}
            >
              <Image
                source={require("../../../assets/logo.png")}
                style={{ width: 52, height: 52 }}
                contentFit="cover"
              />
            </View>
            <Pressable
              onPress={handleDismiss}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: "rgba(255,255,255,0.18)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="close" size={20} color="#ffffff" />
            </Pressable>
          </View>

          <View style={{ gap: 4 }}>
            <Text
              style={
                locale === "ur"
                  ? { color: "#ffffff", fontSize: 24, fontWeight: "900" }
                  : {
                      color: "#ffffff",
                      fontFamily: "BricolageGrotesque_800ExtraBold",
                      fontSize: 28,
                      lineHeight: 32,
                      letterSpacing: -0.9,
                    }
              }
            >
              {identityStep
                ? "verify your id"
                : locale === "ur"
                ? "مددگار لاہور اکاؤنٹ"
                : "madadgaar"}
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.84)", fontSize: 13.5, lineHeight: 19 }}>
              {identityStep
                ? "Step 2 of 2 · Upload CNIC + Live Selfie (1 min) to unlock nearby Lahore job alerts and start sending quotes."
                : locale === "ur"
                ? "اپنے پاکستانی موبائل نمبر سے سائن ان یا رجسٹر کریں — ویب اور موبائل پر ایک ہی اکاؤنٹ۔"
                : "One seamless account across Web & Mobile. Har kaam, aasaan — privacy-first Lahore services."}
            </Text>
          </View>
        </LinearGradient>

        <View style={{ padding: 16, gap: 14, marginTop: -14 }}>
          {identityStep ? (
            /* STEP 2 FOR PROVIDERS: CNIC FRONT + BACK + LIVE SELFIE */
            <Card style={getShadow("md", isDark)}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: colors.text, fontWeight: "900", fontSize: 17 }}>Identity Check (CNIC)</Text>
                <Badge label="Step 2 of 2" tone="violet" />
              </View>

              <Notice
                tone="ok"
                title="Fast Launch Approval (pending_ok)"
                body="Manual review only — NOT connected to NADRA. Your CNIC & selfie stay private and are purged after review. You can start sending quotes right away with an 'ID Under Review' badge."
              />

              {error ? <Notice body={error} tone="bad" /> : null}

              {/* 1. CNIC Front */}
              <View style={{ gap: 6 }}>
                <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5 }}>1. CNIC Front *</Text>
                <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  {cnicFront ? (
                    <Image source={{ uri: cnicFront.uri }} style={{ width: 56, height: 40, borderRadius: 8 }} contentFit="cover" />
                  ) : null}
                  <Button
                    label={cnicFront ? "Retake Camera" : "Camera"}
                    icon={cnicFront ? "checkmark-circle" : "camera-outline"}
                    variant={cnicFront ? "soft" : "secondary"}
                    size="sm"
                    onPress={async () => {
                      const img = await pickAndCleanImage("camera");
                      if (img) setCnicFront(img);
                    }}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Gallery"
                    icon="images-outline"
                    variant="secondary"
                    size="sm"
                    onPress={async () => {
                      const img = await pickAndCleanImage("library");
                      if (img) setCnicFront(img);
                    }}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>

              {/* 2. CNIC Back */}
              <View style={{ gap: 6 }}>
                <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5 }}>2. CNIC Back *</Text>
                <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  {cnicBack ? (
                    <Image source={{ uri: cnicBack.uri }} style={{ width: 56, height: 40, borderRadius: 8 }} contentFit="cover" />
                  ) : null}
                  <Button
                    label={cnicBack ? "Retake Camera" : "Camera"}
                    icon={cnicBack ? "checkmark-circle" : "camera-outline"}
                    variant={cnicBack ? "soft" : "secondary"}
                    size="sm"
                    onPress={async () => {
                      const img = await pickAndCleanImage("camera");
                      if (img) setCnicBack(img);
                    }}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Gallery"
                    icon="images-outline"
                    variant="secondary"
                    size="sm"
                    onPress={async () => {
                      const img = await pickAndCleanImage("library");
                      if (img) setCnicBack(img);
                    }}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>

              {/* 3. Live Selfie Holding CNIC */}
              <View style={{ gap: 6 }}>
                <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5 }}>
                  3. Live Selfie Holding CNIC (Recommended)
                </Text>
                <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  {cnicSelfie ? (
                    <Image source={{ uri: cnicSelfie.uri }} style={{ width: 48, height: 48, borderRadius: 24 }} contentFit="cover" />
                  ) : null}
                  <Button
                    label={cnicSelfie ? "Live Selfie Ready · Retake" : "Take Live Selfie with CNIC"}
                    icon={cnicSelfie ? "checkmark-circle" : "person-circle-outline"}
                    variant={cnicSelfie ? "soft" : "secondary"}
                    size="sm"
                    onPress={async () => {
                      const img = await pickAndCleanImage("camera");
                      if (img) setCnicSelfie(img);
                    }}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>

              {/* Female-Safe Avatar Privacy Toggle */}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: 12,
                  borderRadius: RADII.sm,
                  backgroundColor: colors.surfaceSubtle,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View style={{ flex: 1, paddingRight: 10, gap: 2 }}>
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5 }}>
                    Hide my face photo publicly
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    Show Verified badge & initials only — ideal for female providers.
                  </Text>
                </View>
                <Switch
                  value={hideAvatarPublicly}
                  onValueChange={setHideAvatarPublicly}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              </View>

              <Button
                label="Submit & Start Receiving Jobs"
                icon="shield-checkmark"
                size="lg"
                loading={busy}
                onPress={handleSubmitOnboardingIdentity}
              />

              <Pressable
                onPress={() => {
                  tapHaptic("light");
                  showToast("You can complete CNIC verification anytime from Work & Jobs.", "info");
                  router.replace("/(tabs)");
                }}
                style={{ paddingVertical: 8, alignItems: "center" }}
              >
                <Text style={{ color: colors.textMuted, fontWeight: "700", fontSize: 13 }}>
                  I’ll do this later (browse only)
                </Text>
              </Pressable>
            </Card>
          ) : (
            <Card style={getShadow("md", isDark)}>
              {!otpSent && (
                <SegmentedControl
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: "signup", label: locale === "ur" ? "نیا اکاؤنٹ" : "Create Account" },
                    { value: "signin", label: locale === "ur" ? "لاگ ان" : "Sign In" },
                  ]}
                />
              )}

              {error ? <Notice body={error} tone="bad" /> : null}

              {otpSent ? (
                <View style={{ gap: 16 }}>
                  <Notice
                    tone="ok"
                    title={channel === "whatsapp" ? "WhatsApp OTP Sent" : "SMS OTP Sent"}
                    body={`Enter the 6-digit verification code sent to ${phone}.`}
                  />

                  {devCode ? (
                    <Pressable
                      onPress={() => {
                        tapHaptic("selection");
                        setCode(devCode);
                      }}
                      style={{
                        padding: 12,
                        borderRadius: RADII.sm,
                        backgroundColor: colors.warnSoft,
                        borderWidth: 1,
                        borderColor: colors.warnBorder,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <Text style={{ color: colors.warn, fontWeight: "800", fontSize: 13 }}>
                        Dev Code: {devCode}
                      </Text>
                      <Text style={{ color: colors.warn, fontWeight: "700", fontSize: 12 }}>Tap to autofill →</Text>
                    </Pressable>
                  ) : null}

                  {/* 6 Individual OTP Digit Boxes */}
                  <Pressable onPress={() => otpInputRef.current?.focus()} style={{ gap: 8 }}>
                    <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5 }}>6-Digit Verification Code</Text>
                    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                      {[0, 1, 2, 3, 4, 5].map((idx) => {
                        const char = code[idx] || "";
                        const active = code.length === idx;
                        return (
                          <View
                            key={idx}
                            style={{
                              flex: 1,
                              height: 54,
                              borderRadius: 13,
                              backgroundColor: char ? colors.primarySoft : colors.inputBg,
                              borderWidth: active || char ? 2 : 1,
                              borderColor: active || char ? colors.primary : colors.border,
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Text style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>{char}</Text>
                          </View>
                        );
                      })}
                    </View>
                    <TextInput
                      ref={otpInputRef}
                      value={code}
                      onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
                      keyboardType="number-pad"
                      textContentType="oneTimeCode"
                      maxLength={6}
                      style={{ position: "absolute", opacity: 0, width: 1, height: 1 }}
                    />
                  </Pressable>

                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <Button
                      label="Back"
                      variant="secondary"
                      onPress={() => {
                        setOtpSent(false);
                        setCode("");
                      }}
                      style={{ flex: 1 }}
                    />
                    <Button
                      label={mode === "signup" && role === "worker" ? "Verify & Next (CNIC)" : "Verify & Continue"}
                      onPress={handleVerify}
                      loading={busy}
                      style={{ flex: 2 }}
                    />
                  </View>
                </View>
              ) : (
                <View style={{ gap: 14 }}>
                  {mode === "signup" && (
                    <>
                      {/* Visual Role Cards */}
                      <View style={{ gap: 7 }}>
                        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5 }}>I want to join as</Text>
                        <View style={{ flexDirection: "row", gap: 9 }}>
                          <Pressable
                            onPress={() => {
                              tapHaptic("selection");
                              setRole("customer");
                            }}
                            style={{
                              flex: 1,
                              padding: 13,
                              borderRadius: RADII.sm + 2,
                              backgroundColor: role === "customer" ? colors.primarySoft : colors.surfaceSubtle,
                              borderWidth: 1.5,
                              borderColor: role === "customer" ? colors.primary : colors.border,
                              gap: 4,
                            }}
                          >
                            <Ionicons name="person" size={20} color={role === "customer" ? colors.primary : colors.textMuted} />
                            <Text style={{ color: role === "customer" ? colors.primary : colors.text, fontWeight: "800", fontSize: 14 }}>
                              Customer
                            </Text>
                            <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>Post requests & hire</Text>
                          </Pressable>

                          <Pressable
                            onPress={() => {
                              tapHaptic("selection");
                              setRole("worker");
                            }}
                            style={{
                              flex: 1,
                              padding: 13,
                              borderRadius: RADII.sm + 2,
                              backgroundColor: role === "worker" ? colors.okSoft : colors.surfaceSubtle,
                              borderWidth: 1.5,
                              borderColor: role === "worker" ? colors.ok : colors.border,
                              gap: 4,
                            }}
                          >
                            <Ionicons name="briefcase" size={20} color={role === "worker" ? colors.ok : colors.textMuted} />
                            <Text style={{ color: role === "worker" ? colors.ok : colors.text, fontWeight: "800", fontSize: 14 }}>
                              Provider
                            </Text>
                            <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                              {settings.commissionRateBps === 0 ? "0% launch fee · CNIC next" : "Free to join · CNIC next"}
                            </Text>
                          </Pressable>
                        </View>
                      </View>

                      <FieldInput
                        label="Full Name"
                        leadingIcon="person-outline"
                        value={name}
                        onChangeText={setName}
                        placeholder="e.g. Ayesha Khan or Bilal Ahmad"
                        autoCapitalize="words"
                      />
                    </>
                  )}

                  <FieldInput
                    label="Pakistani Mobile Number"
                    prefix="+92"
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="0300 1234567"
                    keyboardType="phone-pad"
                  />

                  <View style={{ gap: 6 }}>
                    <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5 }}>Receive verification code via</Text>
                    <SegmentedControl
                      value={channel}
                      onChange={setChannel}
                      options={[
                        { value: "whatsapp", label: "WhatsApp (Fastest)" },
                        { value: "sms", label: "SMS" },
                      ]}
                    />
                  </View>

                  {mode === "signup" && role === "worker" && (
                    <View style={{ gap: 10 }}>
                      <Pressable
                        onPress={() => setCatSheetOpen(true)}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: 13,
                          borderRadius: RADII.sm,
                          backgroundColor: colors.surfaceSubtle,
                          borderWidth: 1,
                          borderColor: colors.border,
                        }}
                      >
                        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                          <Ionicons name="grid-outline" size={18} color={colors.primary} />
                          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>
                            Services ({selectedCats.length} selected)
                          </Text>
                        </View>
                        <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 13 }}>Choose →</Text>
                      </Pressable>

                      <View style={{ flexDirection: "row", gap: 8 }}>
                        <Pressable
                          onPress={() => setAreaSheetOpen(true)}
                          style={{
                            flex: 1,
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: 13,
                            borderRadius: RADII.sm,
                            backgroundColor: colors.surfaceSubtle,
                            borderWidth: 1,
                            borderColor: colors.border,
                          }}
                        >
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                            <Ionicons name="location-outline" size={18} color={colors.primary} />
                            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5 }}>
                              Areas ({selectedAreas.length})
                            </Text>
                          </View>
                          <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                        </Pressable>
                        <Button label="GPS" icon="locate" variant="soft" size="sm" loading={locating} onPress={handleAutoPickAreas} />
                      </View>
                    </View>
                  )}

                  <Button
                    label={mode === "signup" ? "Send Verification Code" : "Continue with OTP"}
                    icon="arrow-forward"
                    onPress={handleSendOtp}
                    loading={busy}
                    size="lg"
                  />

                  <Text
                    style={{
                      color: colors.textMuted,
                      fontSize: 11.5,
                      textAlign: "center",
                      lineHeight: 17,
                      marginTop: 2,
                    }}
                  >
                    By continuing, you agree to Madadgaar&apos;s{" "}
                    <Text
                      onPress={() => void Linking.openURL(`${API_BASE_URL}/terms`)}
                      style={{ color: colors.primaryLight, textDecorationLine: "underline", fontWeight: "700" }}
                    >
                      Terms of Service
                    </Text>{" "}
                    and{" "}
                    <Text
                      onPress={() => void Linking.openURL(`${API_BASE_URL}/privacy`)}
                      style={{ color: colors.primaryLight, textDecorationLine: "underline", fontWeight: "700" }}
                    >
                      Privacy Policy
                    </Text>
                    .
                  </Text>
                </View>
              )}
            </Card>
          )}

          {/* Collapsible Demo Accounts Drawer for Quick Testing */}
          {!identityStep && demoAccounts.length > 0 && (
            <Card variant="flat">
              <Pressable
                onPress={() => {
                  tapHaptic("selection");
                  setShowDemos((v) => !v);
                }}
                style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Badge label="DEMO" tone="warn" />
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>
                    1-Tap Test Accounts ({demoAccounts.length})
                  </Text>
                </View>
                <Ionicons name={showDemos ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
              </Pressable>

              {showDemos && (
                <View style={{ gap: 8, marginTop: 4 }}>
                  {demoAccounts.map((acc) => (
                    <Pressable
                      key={acc.phone}
                      onPress={() => handleDemoLogin(acc.phone)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: 12,
                        borderRadius: RADII.sm,
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>{acc.name}</Text>
                        <Text style={{ color: colors.textMuted, fontSize: 12 }}>{acc.phone} · {acc.blurb}</Text>
                      </View>
                      <Badge label={acc.role} tone={acc.role === "admin" ? "warn" : acc.role === "worker" ? "ok" : "violet"} />
                    </Pressable>
                  ))}
                </View>
              )}
            </Card>
          )}
        </View>
      </ScrollView>

      {/* Multi-select Categories Sheet */}
      <BottomSheetModal visible={catSheetOpen} title="Select Services You Offer" onClose={() => setCatSheetOpen(false)}>
        <View style={{ gap: 8 }}>
          {categories.map((c) => {
            const v = getCategoryVisual(c.slug);
            const active = selectedCats.includes(c.id);
            return (
              <Pressable
                key={c.id}
                onPress={() => toggleCat(c.id)}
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
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    backgroundColor: isDark ? v.bgDark : v.bgLight,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name={v.icon as keyof typeof Ionicons.glyphMap} size={17} color={v.color} />
                </View>
                <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14, flex: 1 }}>{c.name}</Text>
                <Ionicons name={active ? "checkbox" : "square-outline"} size={22} color={active ? colors.primary : colors.textMuted} />
              </Pressable>
            );
          })}
        </View>
        <Button label="Done" onPress={() => setCatSheetOpen(false)} />
      </BottomSheetModal>

      {/* Multi-select Areas Sheet */}
      <BottomSheetModal visible={areaSheetOpen} title="Select Lahore Areas You Cover" onClose={() => setAreaSheetOpen(false)}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {areas.map((a) => (
            <Chip key={a.id} label={a.name} active={selectedAreas.includes(a.id)} onPress={() => toggleArea(a.id)} />
          ))}
        </View>
        <Button label="Done" onPress={() => setAreaSheetOpen(false)} />
      </BottomSheetModal>
    </KeyboardAvoidingView>
  );
}
