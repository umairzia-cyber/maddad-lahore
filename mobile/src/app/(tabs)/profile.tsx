import React, { useEffect, useState } from "react";
import { ScrollView, Switch, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/api/client";
import { useApp } from "@/context/AppContext";
import {
  Avatar,
  Badge,
  BottomSheetModal,
  Button,
  Card,
  FieldInput,
  MenuRow,
  Notice,
  SegmentedControl,
} from "@/components/ui";
import { getShadow, RADII } from "@/theme/tokens";

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    colors,
    isDark,
    locale,
    setLocale,
    themeMode,
    setThemeMode,
    user,
    settings,
    appMode,
    setAppMode,
    signOut,
    refreshBootstrap,
    showToast,
  } = useApp();

  const [displayName, setDisplayName] = useState(user?.display_name || "");
  const [prefs, setPrefs] = useState({ in_app: true, push: true, whatsapp: false });
  const [appealText, setAppealText] = useState("");
  const [editNameOpen, setEditNameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDisplayName(user?.display_name || "");
    if (!user) return;
    void api
      .getAccount()
      .then((res) => setPrefs(res.prefs))
      .catch(() => undefined);
  }, [user]);

  const handleSaveName = async () => {
    setBusy(true);
    try {
      await api.updateAccount({ displayName: displayName.trim() });
      await refreshBootstrap();
      setEditNameOpen(false);
      showToast("Name updated.");
    } catch (e: any) {
      showToast(e?.message || "Could not save name.", "error");
    } finally {
      setBusy(false);
    }
  };

  const togglePref = async (key: "in_app" | "push" | "whatsapp", value: boolean) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try {
      await api.updateAccount({ prefs: next });
      showToast("Notification preference saved.");
    } catch {
      showToast("Could not update preference.", "error");
    }
  };

  const handleAppeal = async () => {
    setBusy(true);
    try {
      const res = await api.submitAppeal(appealText);
      setAppealText("");
      showToast(res.message);
    } catch (e: any) {
      showToast(e?.message || "Could not send appeal.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    try {
      const res = await api.deleteAccount(deleteConfirm);
      setDeleteOpen(false);
      await signOut();
      showToast(res.message);
    } catch (e: any) {
      showToast(e?.message || "Could not delete account.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 120 }}>
      {/* Branded Royal Violet Gradient Header */}
      <LinearGradient
        colors={colors.gradientHero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: Math.max(insets.top, 16) + 12,
          paddingBottom: 30,
          paddingHorizontal: 18,
          borderBottomLeftRadius: 28,
          borderBottomRightRadius: 28,
          gap: 14,
        }}
      >
        {user ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <Avatar userId={user.id} name={user.display_name || user.phone} size={64} verified={user.is_worker} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 20, letterSpacing: -0.3 }}>
                {user.display_name || "Madadgaar Member"}
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 13.5, fontWeight: "600" }}>{user.phone}</Text>
              <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
                <View
                  style={{
                    backgroundColor: "rgba(255,255,255,0.2)",
                    paddingHorizontal: 10,
                    paddingVertical: 3,
                    borderRadius: RADII.pill,
                  }}
                >
                  <Text style={{ color: "#FFFFFF", fontSize: 11.5, fontWeight: "700" }}>
                    {user.is_worker ? "Service Provider" : "Customer"}
                  </Text>
                </View>
                {user.is_admin && (
                  <View
                    style={{
                      backgroundColor: "rgba(251,191,36,0.28)",
                      paddingHorizontal: 10,
                      paddingVertical: 3,
                      borderRadius: RADII.pill,
                    }}
                  >
                    <Text style={{ color: "#FEF3C7", fontSize: 11.5, fontWeight: "700" }}>Moderator</Text>
                  </View>
                )}
              </View>
            </View>
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 22, letterSpacing: -0.4 }}>
              {locale === "ur" ? "مددگار لاہور میں خوش آمدید" : "Welcome to Madadgaar"}
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.84)", fontSize: 13.5, lineHeight: 19 }}>
              Sign in with your Pakistani mobile number to post requests, compare private quotes, or offer your services across Lahore.
            </Text>
          </View>
        )}
      </LinearGradient>

      <View style={{ padding: 15, gap: 14, marginTop: -14 }}>
        {!user ? (
          <Card style={getShadow("md", isDark)}>
            <Button label="Sign In / Create Account" icon="log-in-outline" size="lg" onPress={() => router.push("/(auth)/login")} />
          </Card>
        ) : (
          <>
            {/* Customer Mode ⇄ Provider Mode Switcher (for Providers) */}
            {user.is_worker && (
              <Card style={getShadow("md", isDark)}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Ionicons name="swap-horizontal" size={18} color={colors.primary} />
                    <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14.5 }}>App Mode</Text>
                  </View>
                  <Badge
                    label={appMode === "provider" ? "Earning" : "Hiring"}
                    tone={appMode === "provider" ? "ok" : "violet"}
                  />
                </View>
                <SegmentedControl
                  value={appMode}
                  onChange={(next) => {
                    void setAppMode(next);
                  }}
                  options={[
                    { value: "customer", label: "Customer Mode" },
                    { value: "provider", label: "Provider Mode" },
                  ]}
                />
              </Card>
            )}

            {/* Grouped Workspace Menu */}
            <Card style={{ padding: 0, overflow: "hidden", ...getShadow("md", isDark) }}>
              <MenuRow
                icon="briefcase"
                iconColor={user.is_worker ? colors.primary : colors.ok}
                iconBg={user.is_worker ? colors.primarySoft : colors.okSoft}
                title={
                  user.is_worker
                    ? "Provider Hub & Credit Wallet"
                    : settings.commissionRateBps === 0
                    ? "Earn on Madadgaar · 0% Launch Fee"
                    : "Earn on Madadgaar · Become a Provider"
                }
                subtitle={
                  user.is_worker
                    ? "Categories, Lahore areas, CNIC check & credit wallet"
                    : "Offer your services across Lahore & receive local work alerts"
                }
                onPress={() => router.push("/worker/profile")}
              />
              {user.is_worker && (
                <MenuRow
                  icon="person-circle"
                  iconColor={colors.ok}
                  iconBg={colors.okSoft}
                  title="Public Provider Profile"
                  subtitle="Preview how Lahore customers see you"
                  onPress={() => router.push(`/provider/${user.id}`)}
                />
              )}
              <MenuRow
                icon="create-outline"
                title="Display Name"
                rightText={user.display_name || "Set name"}
                onPress={() => setEditNameOpen(true)}
                showBorder={Boolean(user.is_admin)}
              />
              {user.is_admin && (
                <MenuRow
                  icon="shield-checkmark"
                  iconColor={colors.warn}
                  iconBg={colors.warnSoft}
                  title="Moderation & Admin Hub"
                  subtitle="Reports, CNIC reviews, appeals & platform controls"
                  onPress={() => router.push("/admin")}
                  showBorder={false}
                />
              )}
            </Card>
          </>
        )}

        {/* Restricted Account Appeal */}
        {user && user.account_status !== "active" && (
          <Card style={{ borderColor: colors.badBorder }}>
            <Notice
              tone="bad"
              title={`Account ${user.account_status}`}
              body={user.status_reason || "Your account currently has restrictions. You may submit an appeal below."}
            />
            <FieldInput
              label="Appeal Message"
              value={appealText}
              onChangeText={setAppealText}
              multiline
              placeholder="Explain why your account should be reinstated (min 10 characters)..."
            />
            <Button label="Submit Appeal to Moderators" loading={busy} onPress={handleAppeal} />
          </Card>
        )}

        {/* Appearance & Language */}
        <Card>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Ionicons name="color-palette-outline" size={18} color={colors.primary} />
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>Language & Appearance</Text>
          </View>
          <View style={{ gap: 6 }}>
            <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>LANGUAGE (زبان)</Text>
            <SegmentedControl
              value={locale}
              onChange={(next) => {
                void setLocale(next);
              }}
              options={[
                { value: "en", label: "English" },
                { value: "ur", label: "اردو (RTL)" },
              ]}
            />
          </View>
          <View style={{ gap: 6 }}>
            <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "700" }}>THEME</Text>
            <SegmentedControl
              value={themeMode}
              onChange={(next) => {
                void setThemeMode(next);
              }}
              options={[
                { value: "light", label: "Daylight" },
                { value: "dark", label: "Obsidian Dark" },
                { value: "system", label: "System" },
              ]}
            />
          </View>
        </Card>

        {/* Notifications */}
        {user && (
          <Card>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="notifications-outline" size={18} color={colors.primary} />
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>Notification Alerts</Text>
            </View>
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>Mobile Push Alerts</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>Free instant job & quote alerts</Text>
                </View>
                <Switch
                  value={prefs.push}
                  onValueChange={(v) => togglePref("push", v)}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>In-App Alerts</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>Badges & activity feed updates</Text>
                </View>
                <Switch
                  value={prefs.in_app}
                  onValueChange={(v) => togglePref("in_app", v)}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>WhatsApp Opt-In</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>Optional WhatsApp updates</Text>
                </View>
                <Switch
                  value={prefs.whatsapp}
                  onValueChange={(v) => togglePref("whatsapp", v)}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              </View>
            </View>
          </Card>
        )}

        {/* Trust, Support & Session */}
        <Card style={{ padding: 0, overflow: "hidden" }}>
          <MenuRow
            icon="shield-outline"
            title="Safety, Payments, Help & Terms"
            subtitle="Direct cash/EasyPaisa rules, CNIC privacy & legal"
            onPress={() => router.push("/info")}
            showBorder={Boolean(user)}
          />
          {user && (
            <>
              <MenuRow
                icon="log-out-outline"
                title="Sign Out"
                onPress={signOut}
              />
              <MenuRow
                icon="trash-outline"
                title="Delete & Anonymize Account"
                danger
                showBorder={false}
                onPress={() => setDeleteOpen(true)}
              />
            </>
          )}
        </Card>
      </View>

      {/* Edit Display Name Sheet */}
      <BottomSheetModal visible={editNameOpen} title="Update Display Name" onClose={() => setEditNameOpen(false)}>
        <FieldInput label="Full Name" value={displayName} onChangeText={setDisplayName} maxLength={60} />
        <Button label="Save Name" loading={busy} onPress={handleSaveName} />
      </BottomSheetModal>

      {/* Delete Account Sheet */}
      <BottomSheetModal visible={deleteOpen} title="Delete & Anonymize Account" onClose={() => setDeleteOpen(false)}>
        <Notice
          tone="bad"
          body="This permanently removes your phone number, name, photos, identity documents, and addresses. Blocked if you have an active booking."
        />
        <FieldInput label='Type "DELETE" to confirm' value={deleteConfirm} onChangeText={setDeleteConfirm} placeholder="DELETE" />
        <Button label="Permanently Delete Account" variant="danger" loading={busy} onPress={handleDeleteAccount} />
      </BottomSheetModal>
    </ScrollView>
  );
}
