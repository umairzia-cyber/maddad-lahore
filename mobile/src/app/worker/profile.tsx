import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { formatKarachiDate, formatPkr, type PauseMode } from "@shared";
import { api, fileAuthHeaders, fileUrl } from "@/api/client";
import { useApp } from "@/context/AppContext";
import {
  Avatar,
  Badge,
  BottomSheetModal,
  Button,
  Card,
  Chip,
  FieldInput,
  IdentityBadge,
  Notice,
  SegmentedControl,
  tapHaptic,
} from "@/components/ui";
import { appendFileToFormData, pickAndCleanImage, type PickedImage } from "@/utils/media";
import { detectNearestThreeAreaIds } from "@/utils/location";
import { getCategoryVisual, getShadow, RADII } from "@/theme/tokens";

export default function WorkerProfileHubScreen() {
  const router = useRouter();
  const { colors, isDark, user, categories, areas, features, refreshBootstrap, showToast } = useApp();

  const profileQ = useQuery({
    queryKey: ["worker-profile"],
    queryFn: api.getWorkerProfile,
    enabled: Boolean(user),
  });
  const walletQ = useQuery({
    queryKey: ["worker-wallet"],
    queryFn: api.getWallet,
    enabled: Boolean(user),
  });

  const [displayName, setDisplayName] = useState(user?.display_name || "");
  const [bio, setBio] = useState("");
  const [experienceYears, setExperienceYears] = useState("0");
  const defaultAreaId = areas.find((a) => a.name.toLowerCase() === "gulberg")?.id ?? areas[0]?.id ?? 2;
  const [selectedCats, setSelectedCats] = useState<number[]>([categories[0]?.id ?? 9]);
  const [selectedAreas, setSelectedAreas] = useState<number[]>([defaultAreaId]);
  const [pauseMode, setPauseMode] = useState<PauseMode>("active");
  const [hideAvatarPublicly, setHideAvatarPublicly] = useState(false);
  const [catSheetOpen, setCatSheetOpen] = useState(false);
  const [areaSheetOpen, setAreaSheetOpen] = useState(false);

  const [cnicFront, setCnicFront] = useState<PickedImage | null>(null);
  const [cnicBack, setCnicBack] = useState<PickedImage | null>(null);
  const [cnicSelfie, setCnicSelfie] = useState<PickedImage | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const p = profileQ.data?.profile;
    if (!p) return;
    setBio(p.bio || "");
    setExperienceYears(String(p.experience_years ?? 0));
    if (p.categories?.length) setSelectedCats(p.categories);
    if (p.areas?.length) setSelectedAreas(p.areas);
    setHideAvatarPublicly(Boolean(p.hide_avatar_publicly));
    if (!p.accepting_bids) setPauseMode("indefinite");
    else if (p.paused_until && new Date(p.paused_until) > new Date()) setPauseMode("24h");
    else setPauseMode("active");
  }, [profileQ.data]);

  const toggleCat = (id: number) =>
    setSelectedCats((prev) => (prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]));
  const toggleArea = (id: number) =>
    setSelectedAreas((prev) => (prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]));

  const handleSave = async () => {
    setBusy(true);
    try {
      await api.saveWorkerProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
        experienceYears: Number(experienceYears) || 0,
        categoryIds: selectedCats,
        areaIds: selectedAreas,
        acceptingBids: pauseMode !== "indefinite",
        pauseMode,
        hideAvatarPublicly,
      });
      await Promise.all([profileQ.refetch(), refreshBootstrap()]);
      showToast("Provider profile saved!");
    } catch (e: any) {
      showToast(e?.message || "Could not save profile.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleUploadAvatar = async (source: "camera" | "library") => {
    const img = await pickAndCleanImage(source);
    if (!img) return;
    setBusy(true);
    try {
      const fd = new FormData();
      appendFileToFormData(fd, "avatar", img);
      await api.uploadAvatar(fd);
      await profileQ.refetch();
      showToast("Profile photo updated.");
    } catch (e: any) {
      showToast(e?.message || "Could not upload avatar.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleUploadPortfolio = async () => {
    const img = await pickAndCleanImage("library");
    if (!img) return;
    setBusy(true);
    try {
      const fd = new FormData();
      appendFileToFormData(fd, "photo", img);
      await api.uploadWorkerPhoto(fd);
      await profileQ.refetch();
      showToast("Work sample uploaded.");
    } catch (e: any) {
      showToast(e?.message || "Could not upload photo.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitIdentity = async () => {
    if (!cnicFront || !cnicBack) {
      showToast("Add both CNIC Front and CNIC Back photos first.", "error");
      return;
    }
    setBusy(true);
    try {
      const fd = new FormData();
      appendFileToFormData(fd, "cnic_front", cnicFront);
      appendFileToFormData(fd, "cnic_back", cnicBack);
      if (cnicSelfie) appendFileToFormData(fd, "selfie_with_cnic", cnicSelfie);
      const res = await api.submitIdentity(fd);
      setCnicFront(null);
      setCnicBack(null);
      setCnicSelfie(null);
      await profileQ.refetch();
      showToast(res.message);
    } catch (e: any) {
      showToast(e?.message || "Identity submission failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  const profile = profileQ.data?.profile;
  const photoIds = profileQ.data?.photoIds ?? [];
  const wallet = walletQ.data;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 15, gap: 15, paddingBottom: 48 }}>
      {/* Sleek Obsidian-Violet Credit Wallet Card */}
      <LinearGradient
        colors={colors.gradientDarkCard}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          {
            borderRadius: RADII.lg,
            padding: 20,
            gap: 12,
            borderWidth: 1,
            borderColor: "rgba(167,139,250,0.3)",
            overflow: "hidden",
          },
          getShadow("glow", isDark),
        ]}
      >
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
            <Ionicons name="wallet" size={18} color="#C4B5FD" />
            <Text style={{ color: "#E9D5FF", fontWeight: "700", fontSize: 13.5 }}>PROVIDER CREDIT WALLET</Text>
          </View>
          <View
            style={{
              backgroundColor: "rgba(16,185,129,0.2)",
              borderColor: "rgba(52,211,153,0.45)",
              borderWidth: 1,
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: RADII.pill,
            }}
          >
            <Text style={{ color: "#6EE7B7", fontSize: 11, fontWeight: "800" }}>
              {!wallet || wallet.commission_rate_bps === 0
                ? "0% Launch Fee"
                : `${(wallet.commission_rate_bps / 100).toFixed(1)}% hire fee`}
            </Text>
          </View>
        </View>

        <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 32, letterSpacing: -0.8 }}>
          {formatPkr(wallet?.balance_pkr ?? 0)}
        </Text>

        <Text style={{ color: "rgba(255,255,255,0.72)", fontSize: 12.5, lineHeight: 18 }}>
          {!wallet || wallet.commission_rate_bps === 0
            ? "Quoting and getting hired in Lahore is 100% free during our launch period."
            : "Small hire fee deducted only when hired; automatically refunded if cancelled before start."}
        </Text>

        {wallet && wallet.transactions.length > 0 && (
          <View style={{ gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.12)" }}>
            {wallet.transactions.slice(0, 4).map((tx) => (
              <View key={tx.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ color: "rgba(255,255,255,0.78)", fontSize: 12, flex: 1 }} numberOfLines={1}>
                  {tx.note || tx.kind}
                </Text>
                <Text style={{ color: tx.amount_pkr >= 0 ? "#6EE7B7" : "#FCA5A5", fontWeight: "800", fontSize: 12 }}>
                  {tx.amount_pkr >= 0 ? `+${formatPkr(tx.amount_pkr)}` : `-${formatPkr(Math.abs(tx.amount_pkr))}`}
                </Text>
              </View>
            ))}
          </View>
        )}
      </LinearGradient>

      {/* Profile, Zones & Snooze */}
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16 }}>Profile & Work Zones</Text>
          {user && profile ? (
            <Button label="Public View" icon="open-outline" variant="soft" size="sm" onPress={() => router.push(`/provider/${user.id}`)} />
          ) : null}
        </View>

        <FieldInput label="Display Name" value={displayName} onChangeText={setDisplayName} placeholder="e.g. Sana Mehndi / Tariq" />
        <FieldInput
          label="About Your Services"
          value={bio}
          onChangeText={setBio}
          multiline
          placeholder="Describe your experience, specialties, or typical rates..."
        />
        <FieldInput
          label="Years of Experience"
          value={experienceYears}
          onChangeText={(t) => setExperienceYears(t.replace(/\D/g, ""))}
          keyboardType="number-pad"
        />

        {/* Compact Categories & Areas Pickers */}
        <View style={{ gap: 9 }}>
          <Pressable
            onPress={() => {
              tapHaptic("light");
              setCatSheetOpen(true);
            }}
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
              <Ionicons name="grid" size={18} color={colors.primary} />
              <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>
                Services Offered ({selectedCats.length})
              </Text>
            </View>
            <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 13 }}>Edit →</Text>
          </Pressable>

          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              onPress={() => {
                tapHaptic("light");
                setAreaSheetOpen(true);
              }}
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
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Ionicons name="location" size={18} color={colors.primary} />
                <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14 }}>
                  Lahore Areas ({selectedAreas.length})
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.primary} />
            </Pressable>
            <Button
              label="GPS"
              icon="locate"
              variant="soft"
              size="sm"
              onPress={async () => {
                const res = await detectNearestThreeAreaIds(areas);
                if ("error" in res) showToast(res.error, "info");
                else {
                  setSelectedAreas(res);
                  showToast("Auto-selected your 3 nearest Lahore areas!");
                }
              }}
            />
          </View>
        </View>

        {/* Availability Snooze */}
        <View style={{ gap: 7, paddingTop: 4 }}>
          <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5 }}>Alert Availability</Text>
          <SegmentedControl
            value={pauseMode}
            onChange={(next) => setPauseMode(next)}
            options={[
              { value: "active", label: "Active" },
              { value: "24h", label: "24h" },
              { value: "72h", label: "3 Days" },
              { value: "indefinite", label: "Paused" },
            ]}
          />
          {profile?.paused_until && new Date(profile.paused_until) > new Date() && (
            <Text style={{ color: colors.warn, fontSize: 12, fontWeight: "600" }}>
              Snoozed until {formatKarachiDate(profile.paused_until)} (auto-resumes).
            </Text>
          )}
        </View>

        {/* Female-Safe Avatar Privacy */}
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
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5 }}>Hide face photo publicly</Text>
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

        <Button label="Save Provider Profile" icon="checkmark-circle-outline" loading={busy} onPress={handleSave} />
      </Card>

      {/* Profile Photo & Portfolio */}
      {features.photoUploadsEnabled && user && (
        <Card>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15.5 }}>Photo & Work Portfolio</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Avatar
              userId={user.id}
              name={user.display_name}
              hasAvatar={Boolean(profile?.has_avatar)}
              size={62}
              verified={profile?.identity_status === "verified"}
            />
            <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Button label="Camera" icon="camera-outline" variant="secondary" size="sm" onPress={() => handleUploadAvatar("camera")} />
              <Button label="Gallery" icon="images-outline" variant="secondary" size="sm" onPress={() => handleUploadAvatar("library")} />
              {profile?.has_avatar && (
                <Button
                  label="Remove"
                  variant="ghost"
                  size="sm"
                  onPress={async () => {
                    await api.removeAvatar();
                    await profileQ.refetch();
                    showToast("Photo removed.");
                  }}
                />
              )}
            </View>
          </View>

          <Button label="Add Work Sample Photo" icon="add-circle-outline" variant="soft" size="sm" onPress={handleUploadPortfolio} />
          {photoIds.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingTop: 4 }}>
              {photoIds.map((pid) => (
                <View key={pid} style={{ position: "relative" }}>
                  <Image
                    source={{ uri: fileUrl(`/files/worker-photo/${pid}`), headers: fileAuthHeaders() }}
                    style={{ width: 96, height: 96, borderRadius: 14 }}
                    contentFit="cover"
                  />
                  <Pressable
                    onPress={async () => {
                      await api.removeWorkerPhoto(pid);
                      await profileQ.refetch();
                    }}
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
          )}
        </Card>
      )}

      {/* CNIC + Live Selfie Verification */}
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15.5 }}>Identity Check (CNIC)</Text>
          <IdentityBadge status={profile?.identity_status} />
        </View>
        <Notice
          tone="violet"
          body="Manual document review only — NOT connected to NADRA. Your CNIC and selfie are strictly private, never shown publicly, and purged after review."
        />
        {profile?.identity_status !== "verified" && profile?.identity_status !== "pending_review" && (
          <View style={{ gap: 9 }}>
            <Button
              label={cnicFront ? "CNIC Front Ready" : "1. Capture CNIC Front"}
              icon={cnicFront ? "checkmark-circle" : "card-outline"}
              variant={cnicFront ? "soft" : "secondary"}
              size="sm"
              onPress={async () => {
                const img = await pickAndCleanImage("camera");
                if (img) setCnicFront(img);
              }}
            />
            <Button
              label={cnicBack ? "CNIC Back Ready" : "2. Capture CNIC Back"}
              icon={cnicBack ? "checkmark-circle" : "card-outline"}
              variant={cnicBack ? "soft" : "secondary"}
              size="sm"
              onPress={async () => {
                const img = await pickAndCleanImage("camera");
                if (img) setCnicBack(img);
              }}
            />
            <Button
              label={cnicSelfie ? "Live Selfie Ready" : "3. Take Live Selfie with CNIC (Recommended)"}
              icon={cnicSelfie ? "checkmark-circle" : "person-circle-outline"}
              variant={cnicSelfie ? "soft" : "secondary"}
              size="sm"
              onPress={async () => {
                const img = await pickAndCleanImage("camera");
                if (img) setCnicSelfie(img);
              }}
            />
            <Button label="Submit for Manual Review" icon="shield-checkmark-outline" loading={busy} onPress={handleSubmitIdentity} />
          </View>
        )}
      </Card>

      {/* Multi-select Categories Sheet */}
      <BottomSheetModal visible={catSheetOpen} title="Services You Offer" onClose={() => setCatSheetOpen(false)}>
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
      <BottomSheetModal visible={areaSheetOpen} title="Lahore Coverage Areas" onClose={() => setAreaSheetOpen(false)}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {areas.map((a) => (
            <Chip key={a.id} label={a.name} active={selectedAreas.includes(a.id)} onPress={() => toggleArea(a.id)} />
          ))}
        </View>
        <Button label="Done" onPress={() => setAreaSheetOpen(false)} />
      </BottomSheetModal>
    </ScrollView>
  );
}
