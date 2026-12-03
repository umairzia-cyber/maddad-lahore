import React, { useCallback } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { formatBudget, formatDistanceLabel, formatPkr } from "@shared";
import { api } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { Badge, Button, EmptyState, Notice, SkeletonCard, tapHaptic } from "@/components/ui";
import { getCategoryVisual, getShadow, RADII } from "@/theme/tokens";

export function ProviderHomeView() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    colors,
    isDark,
    setThemeMode,
    locale,
    user,
    unreadNotifications,
    toggleAppMode,
  } = useApp();

  const workerJobsQ = useQuery({
    queryKey: ["worker-jobs"],
    queryFn: api.workerJobs,
    enabled: Boolean(user?.is_worker),
  });
  const profileQ = useQuery({
    queryKey: ["worker-profile"],
    queryFn: api.getWorkerProfile,
    enabled: Boolean(user?.is_worker),
  });
  const walletQ = useQuery({
    queryKey: ["worker-wallet"],
    queryFn: api.getWallet,
    enabled: Boolean(user?.is_worker),
  });

  const refetchWorkerJobs = workerJobsQ.refetch;
  const refetchProfile = profileQ.refetch;
  const refetchWallet = walletQ.refetch;
  const isWorkerUser = Boolean(user?.is_worker);

  useFocusEffect(
    useCallback(() => {
      if (!isWorkerUser) return;
      void refetchWorkerJobs();
      void refetchProfile();
      void refetchWallet();
    }, [isWorkerUser, refetchWorkerJobs, refetchProfile, refetchWallet]),
  );

  const profile = profileQ.data?.profile;
  const wallet = walletQ.data;
  const isPaused =
    !profile?.accepting_bids ||
    Boolean(profile?.paused_until && new Date(profile.paused_until) > new Date());
  const identityStatus = profile?.identity_status;
  const items = workerJobsQ.data?.items ?? [];

  const [manualRefreshing, setManualRefreshing] = React.useState(false);

  const handleRefresh = () => {
    setManualRefreshing(true);
    void Promise.all([workerJobsQ.refetch(), profileQ.refetch(), walletQ.refetch()]).finally(() => {
      setManualRefreshing(false);
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Branded Provider Mode Top Header */}
      <View
        style={{
          paddingTop: Math.max(insets.top, 12) + 6,
          paddingBottom: 12,
          paddingHorizontal: 16,
          backgroundColor: colors.surface,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
          <View
            style={[
              { width: 40, height: 40, borderRadius: 12, overflow: "hidden" },
              getShadow("sm", isDark),
            ]}
          >
            <Image
              source={require("../../assets/logo.png")}
              style={{ width: 40, height: 40 }}
              contentFit="cover"
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text
              style={
                locale === "ur"
                  ? { color: colors.text, fontWeight: "800", fontSize: 18 }
                  : {
                      color: colors.text,
                      fontFamily: "BricolageGrotesque_800ExtraBold",
                      fontSize: 21,
                      lineHeight: 24,
                      letterSpacing: -0.7,
                    }
              }
            >
              {locale === "ur" ? "مددگار پرووائیڈر" : "madadgaar"}
            </Text>
            <Pressable
              onPress={() => {
                tapHaptic("medium");
                void toggleAppMode();
              }}
              style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 }}
            >
              <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: colors.ok }} />
              <Text style={{ color: colors.ok, fontSize: 12, fontWeight: "800" }}>Provider Mode</Text>
              <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: "600" }}>· Switch ⇄</Text>
            </Pressable>
          </View>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pressable
            onPress={() => {
              tapHaptic("light");
              void setThemeMode(isDark ? "light" : "dark");
            }}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: colors.surfaceSubtle,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name={isDark ? "sunny" : "moon"} size={18} color={colors.primary} />
          </Pressable>
          <Pressable
            onPress={() => {
              tapHaptic("light");
              router.push("/(tabs)/alerts");
            }}
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: colors.surfaceSubtle,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
            }}
          >
            <Ionicons name="notifications-outline" size={19} color={colors.text} />
            {unreadNotifications > 0 && (
              <View
                style={{
                  position: "absolute",
                  top: 6,
                  right: 7,
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: colors.primary,
                }}
              />
            )}
          </Pressable>
        </View>
      </View>

      <FlatList
        data={workerJobsQ.isLoading ? [] : items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 15, gap: 13, paddingBottom: 112 }}
        refreshControl={
          <RefreshControl refreshing={manualRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 4 }}>
            {/* Obsidian-Violet Live Status & Wallet Dashboard Card */}
            <Pressable
              onPress={() => {
                tapHaptic("light");
                router.push("/worker/profile");
              }}
              style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}
            >
              <LinearGradient
                colors={colors.gradientDarkCard}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  {
                    borderRadius: RADII.lg,
                    padding: 18,
                    gap: 14,
                    borderWidth: 1,
                    borderColor: "rgba(167, 139, 250, 0.28)",
                  },
                  getShadow("glow", isDark),
                ]}
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 7,
                      backgroundColor: isPaused ? "rgba(251, 191, 36, 0.16)" : "rgba(16, 185, 129, 0.18)",
                      borderColor: isPaused ? "rgba(251, 191, 36, 0.4)" : "rgba(52, 211, 153, 0.4)",
                      borderWidth: 1,
                      paddingHorizontal: 11,
                      paddingVertical: 5,
                      borderRadius: RADII.pill,
                    }}
                  >
                    <View
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: isPaused ? "#FBBF24" : "#34D399",
                      }}
                    />
                    <Text style={{ color: isPaused ? "#FDE68A" : "#A7F3D0", fontSize: 12, fontWeight: "800" }}>
                      {isPaused ? "Alerts Paused" : "Online · Receiving Jobs"}
                    </Text>
                  </View>

                  <View
                    style={{
                      backgroundColor: "rgba(255,255,255,0.12)",
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: RADII.pill,
                    }}
                  >
                    <Text style={{ color: "#E9D5FF", fontSize: 11, fontWeight: "800" }}>
                      {!wallet || wallet.commission_rate_bps === 0
                        ? "Launch · 0% Fee"
                        : `${(wallet.commission_rate_bps / 100).toFixed(1)}% Wallet Fee`}
                    </Text>
                  </View>
                </View>

                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
                  <View style={{ gap: 2 }}>
                    <Text style={{ color: "rgba(255,255,255,0.68)", fontSize: 11.5, fontWeight: "700" }}>
                      CREDIT WALLET
                    </Text>
                    <Text style={{ color: "#FFFFFF", fontSize: 26, fontWeight: "900", letterSpacing: -0.6 }}>
                      {formatPkr(wallet?.balance_pkr ?? 0)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Text style={{ color: "#C4B5FD", fontSize: 13, fontWeight: "700" }}>Manage Hub</Text>
                    <Ionicons name="chevron-forward" size={16} color="#C4B5FD" />
                  </View>
                </View>
              </LinearGradient>
            </Pressable>

            {/* CNIC Onboarding Reminder Banner if unsubmitted */}
            {identityStatus === "unsubmitted" && (
              <View
                style={{
                  backgroundColor: colors.warnSoft,
                  borderColor: colors.warnBorder,
                  borderWidth: 1,
                  borderRadius: RADII.md,
                  padding: 14,
                  gap: 8,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Ionicons name="shield-half" size={19} color={colors.warn} />
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14, flex: 1 }}>
                    Complete CNIC Verification (1 min)
                  </Text>
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>
                  Upload your CNIC Front, Back & Live Selfie to start sending quotes to Lahore customers.
                </Text>
                <Button
                  label="Upload CNIC & Selfie →"
                  icon="shield-checkmark-outline"
                  size="sm"
                  onPress={() => router.push("/worker/profile")}
                />
              </View>
            )}

            {identityStatus === "pending_review" && (
              <Notice
                tone="ok"
                title="ID Under Review · Quoting Active"
                body="Your CNIC is queued for manual review. You can already quote on matching requests below."
              />
            )}

            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: colors.text, fontWeight: "900", fontSize: 17, letterSpacing: -0.3 }}>
                Nearby Work ({items.length})
              </Text>
              <Pressable
                onPress={() => {
                  tapHaptic("selection");
                  router.push("/worker/profile");
                }}
              >
                <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 13 }}>Edit Zones →</Text>
              </Pressable>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const distLabel = formatDistanceLabel(item.approx_distance_km, locale);
          const visual = getCategoryVisual(item.category);
          return (
            <Pressable
              onPress={() => {
                tapHaptic("light");
                router.push(`/job/${item.id}`);
              }}
              style={({ pressed }) => [
                {
                  backgroundColor: colors.surface,
                  borderRadius: RADII.md,
                  borderWidth: 1,
                  borderColor: colors.border,
                  overflow: "hidden",
                  flexDirection: "row",
                  transform: [{ scale: pressed ? 0.985 : 1 }],
                },
                getShadow("sm", isDark),
              ]}
            >
              <View style={{ width: 4, backgroundColor: item.asap ? colors.warn : colors.primary }} />
              <View style={{ flex: 1, padding: 15, gap: 10 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap", flex: 1 }}>
                    {distLabel ? (
                      <Badge label={distLabel} tone="ok" icon="navigate" />
                    ) : (
                      <Badge label={item.area} tone="violet" icon="location" />
                    )}
                    {item.asap ? <Badge label="Urgent" tone="warn" icon="flash" /> : null}
                    {item.my_bid_status ? (
                      <Badge label={`Quote: ${item.my_bid_status}`} tone="violet" icon="checkmark-circle" />
                    ) : null}
                  </View>
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 9,
                      backgroundColor: isDark ? visual.bgDark : visual.bgLight,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Ionicons name={visual.icon as keyof typeof Ionicons.glyphMap} size={15} color={visual.color} />
                  </View>
                </View>

                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, lineHeight: 22, letterSpacing: -0.2 }}>
                  {item.title}
                </Text>

                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Ionicons name="pricetag-outline" size={13} color={colors.textMuted} />
                    <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "600" }}>{item.category}</Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Ionicons name="location-outline" size={13} color={colors.textMuted} />
                    <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "600" }}>{item.area}</Text>
                  </View>
                </View>

                {item.bid_count >= 2 && item.market_lowest_bid != null && (
                  <Notice
                    tone="violet"
                    body={`Market signal: ${item.bid_count} quotes sent · Lowest so far: ${formatPkr(item.market_lowest_bid)} (identities private)`}
                  />
                )}

                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingTop: 10,
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                  }}
                >
                  <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 14.5 }}>
                    {formatBudget(item.budget_min, item.budget_max)}
                  </Text>
                  <View
                    style={{
                      backgroundColor: colors.primarySoft,
                      borderColor: colors.primaryBorder,
                      borderWidth: 1,
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: RADII.pill,
                    }}
                  >
                    <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 12.5 }}>
                      {item.my_bid_status ? "Update Quote →" : "Send Quote →"}
                    </Text>
                  </View>
                </View>
              </View>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          workerJobsQ.isLoading ? (
            <View style={{ gap: 12 }}>
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : (
            <EmptyState
              icon="navigate-outline"
              title="No matching nearby requests right now"
              body="Make sure your alerts are active and your categories & Lahore neighbourhoods are up to date."
              actionLabel="Update Provider Hub"
              onAction={() => router.push("/worker/profile")}
            />
          )
        }
      />
    </View>
  );
}
