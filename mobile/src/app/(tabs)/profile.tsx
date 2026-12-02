import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/api/client";
import { useApp } from "@/context/AppContext";
import {
  Avatar,
  Badge,
  Button,
  Card,
  FieldInput,
  MenuRow,
  Notice,
  SegmentedControl,
  tapHaptic,
} from "@/components/ui";
import { getShadow, RADII } from "@/theme/tokens";

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    colors,
    isDark,
    locale,
    themeMode,
    user,
    settings,
    appMode,
    setAppMode,
    signOut,
    showToast,
  } = useApp();

  const [appealText, setAppealText] = useState("");
  const [busy, setBusy] = useState(false);

  const settingsSummary = `${locale === "ur" ? "اردو" : "English"} · ${
    themeMode === "dark" ? "Dark" : themeMode === "light" ? "Daylight" : "System"
  }`;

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
              {locale === "ur" ? "مددگار لاہور میں خوش آمدید" : "Your Madadgaar Account"}
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.84)", fontSize: 13.5, lineHeight: 19 }}>
              Sign in with your Pakistani mobile number to post requests, compare private quotes, or offer your services across Lahore.
            </Text>
          </View>
        )}
      </LinearGradient>

      <View style={{ padding: 15, gap: 14, marginTop: -14 }}>
        {!user ? (
          <>
            <Card style={getShadow("md", isDark)}>
              <Button
                label="Sign In / Create Account"
                icon="log-in-outline"
                size="lg"
                onPress={() => router.push("/(auth)/login")}
              />
            </Card>

            {/* Clear Provider Entry Point for Guests */}
            <Pressable
              onPress={() => {
                tapHaptic("light");
                router.push({ pathname: "/(auth)/login", params: { mode: "signup", role: "worker" } });
              }}
              style={({ pressed }) => [
                {
                  backgroundColor: colors.surface,
                  borderRadius: RADII.lg,
                  padding: 16,
                  borderWidth: 1,
                  borderColor: colors.okBorder,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 13,
                  transform: [{ scale: pressed ? 0.985 : 1 }],
                },
                getShadow("sm", isDark),
              ]}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  backgroundColor: colors.okSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="briefcase" size={21} color={colors.ok} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>Offer Services in Lahore</Text>
                  {settings.commissionRateBps === 0 && <Badge label="0% Launch" tone="ok" />}
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 12.5, lineHeight: 17.5 }}>
                  Verify CNIC in 1 min and start quoting on nearby local requests.
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          </>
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
                showBorder={Boolean(user.is_worker || user.is_admin)}
              />
              {user.is_worker && (
                <MenuRow
                  icon="person-circle"
                  iconColor={colors.ok}
                  iconBg={colors.okSoft}
                  title="Public Provider Profile"
                  subtitle="Preview how Lahore customers see you"
                  onPress={() => router.push(`/provider/${user.id}`)}
                  showBorder={Boolean(user.is_admin)}
                />
              )}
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

        {/* Settings, Trust & Session Hub */}
        <Card style={{ padding: 0, overflow: "hidden" }}>
          <MenuRow
            icon="settings-outline"
            title="App Settings"
            subtitle={user ? "Language, theme, notifications & profile details" : "Language & appearance"}
            rightText={settingsSummary}
            onPress={() => router.push("/settings")}
          />
          <MenuRow
            icon="shield-outline"
            title="Safety, Payments, Help & Terms"
            subtitle="Direct cash/EasyPaisa rules, CNIC privacy & legal"
            onPress={() => router.push("/info")}
            showBorder={Boolean(user)}
          />
          {user && (
            <MenuRow
              icon="log-out-outline"
              title="Sign Out"
              showBorder={false}
              onPress={signOut}
            />
          )}
        </Card>
      </View>
    </ScrollView>
  );
}
