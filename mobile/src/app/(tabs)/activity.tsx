import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { formatBudget, formatDistanceLabel, formatKarachiDate, formatPkr, statusLabelText } from "@shared";
import { api } from "@/api/client";
import { useApp } from "@/context/AppContext";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Notice,
  SegmentedControl,
  SkeletonCard,
  tapHaptic,
} from "@/components/ui";
import { getCategoryVisual, getShadow, RADII } from "@/theme/tokens";

type SubTab = "find_work" | "my_requests" | "bookings" | "my_quotes";

export default function ActivityScreen() {
  const router = useRouter();
  const { colors, isDark, locale, user, appMode, showToast } = useApp();
  const [subTab, setSubTab] = useState<SubTab>(
    user?.is_worker && appMode === "provider" ? "my_quotes" : "my_requests",
  );

  useEffect(() => {
    if (user?.is_worker && appMode === "provider") {
      setSubTab((cur) => (cur === "my_requests" ? "my_quotes" : cur));
    } else {
      setSubTab((cur) => (cur === "find_work" || cur === "my_quotes" ? "my_requests" : cur));
    }
  }, [appMode, user?.is_worker]);

  const workerJobsQ = useQuery({
    queryKey: ["worker-jobs"],
    queryFn: api.workerJobs,
    enabled: Boolean(user?.is_worker),
  });
  const workerProfileQ = useQuery({
    queryKey: ["worker-profile"],
    queryFn: api.getWorkerProfile,
    enabled: Boolean(user?.is_worker),
  });
  const myJobsQ = useQuery({
    queryKey: ["my-jobs"],
    queryFn: api.myJobs,
    enabled: Boolean(user),
  });
  const bookingsQ = useQuery({
    queryKey: ["my-bookings"],
    queryFn: api.myBookings,
    enabled: Boolean(user),
  });
  const myBidsQ = useQuery({
    queryKey: ["my-bids"],
    queryFn: api.workerBids,
    enabled: Boolean(user?.is_worker),
  });

  const refetchMyJobs = myJobsQ.refetch;
  const refetchBookings = bookingsQ.refetch;
  const refetchWorkerJobs = workerJobsQ.refetch;
  const refetchMyBids = myBidsQ.refetch;
  const isSignedIn = Boolean(user);
  const isWorkerUser = Boolean(user?.is_worker);

  const [manualRefreshing, setManualRefreshing] = useState(false);

  const runManualRefresh = (fn: () => Promise<unknown>) => {
    setManualRefreshing(true);
    void fn().finally(() => setManualRefreshing(false));
  };

  useFocusEffect(
    useCallback(() => {
      if (!isSignedIn) return;
      void refetchMyJobs();
      void refetchBookings();
      if (isWorkerUser) {
        void refetchWorkerJobs();
        void refetchMyBids();
      }
    }, [isSignedIn, isWorkerUser, refetchMyJobs, refetchBookings, refetchWorkerJobs, refetchMyBids]),
  );

  const tabOptions = useMemo(() => {
    const opts: { value: SubTab; label: string; badge?: number }[] = [];
    if (user?.is_worker && appMode === "provider") {
      opts.push({ value: "my_quotes", label: "My Quotes", badge: myBidsQ.data?.items?.length });
      opts.push({ value: "bookings", label: "Bookings", badge: bookingsQ.data?.items?.length });
      opts.push({ value: "find_work", label: "Nearby", badge: workerJobsQ.data?.items?.length });
    } else {
      opts.push({ value: "my_requests", label: "My Requests", badge: myJobsQ.data?.items?.length });
      opts.push({ value: "bookings", label: "Bookings", badge: bookingsQ.data?.items?.length });
    }
    return opts;
  }, [user?.is_worker, appMode, workerJobsQ.data, myJobsQ.data, bookingsQ.data, myBidsQ.data]);

  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, justifyContent: "center" }}>
        <EmptyState
          icon="briefcase-outline"
          title="Track requests, quotes & bookings"
          body="Sign in with your Pakistani mobile number to manage bookings, compare quotes, or receive nearby Lahore work alerts."
          actionLabel="Sign In / Create Account"
          onAction={() => router.push("/(auth)/login")}
        />
      </View>
    );
  }

  const handleWithdraw = async (bidId: string) => {
    try {
      await api.withdrawBid(bidId);
      showToast("Quote withdrawn.");
      void myBidsQ.refetch();
    } catch (e: any) {
      showToast(e?.message || "Could not withdraw quote.", "error");
    }
  };

  const identityStatus = workerProfileQ.data?.profile?.identity_status;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Sleek Segmented Control Header */}
      <View
        style={{
          paddingHorizontal: 14,
          paddingTop: 10,
          paddingBottom: 10,
          backgroundColor: colors.surface,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          gap: 10,
        }}
      >
        <SegmentedControl value={subTab} onChange={setSubTab} options={tabOptions} />

        {/* Persistent Provider CNIC Verification Banner */}
        {user.is_worker && identityStatus === "unsubmitted" && (
          <View
            style={{
              backgroundColor: colors.warnSoft,
              borderColor: colors.warnBorder,
              borderWidth: 1,
              borderRadius: RADII.sm + 2,
              padding: 12,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <Ionicons name="shield-half" size={18} color={colors.warn} />
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13.5, flex: 1 }}>
                Complete CNIC Check (1 min) to Send Quotes
              </Text>
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 17.5 }}>
              Upload your CNIC Front, Back & Live Selfie to unlock nearby Lahore job alerts.
            </Text>
            <Button
              label="Upload CNIC & Selfie →"
              icon="shield-checkmark-outline"
              size="sm"
              onPress={() => router.push("/worker/profile")}
            />
          </View>
        )}

        {user.is_worker && identityStatus === "pending_review" && subTab === "find_work" && (
          <Notice
            tone="ok"
            title="ID Under Review · Quoting Unlocked"
            body="Your CNIC is queued for manual review. Under our launch policy, you can already send quotes on nearby Lahore requests."
          />
        )}
      </View>

      {subTab === "find_work" && (
        <FlatList
          data={workerJobsQ.isLoading ? [] : workerJobsQ.data?.items ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 112 }}
          refreshControl={
            <RefreshControl
              refreshing={manualRefreshing}
              onRefresh={() => runManualRefresh(() => workerJobsQ.refetch())}
              tintColor={colors.primary}
            />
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
                        <Badge label={distLabel} tone="violet" icon="navigate" />
                      ) : (
                        <Badge label={item.area} tone="violet" icon="location" />
                      )}
                      {item.asap ? <Badge label="Urgent" tone="warn" icon="flash" /> : null}
                      {item.my_bid_status ? (
                        <Badge label={`Quote: ${item.my_bid_status}`} tone="ok" icon="checkmark-circle" />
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
                body="Make sure your provider alerts are active (not snoozed) and your categories & Lahore neighbourhoods are up to date."
                actionLabel="Edit Provider Hub"
                onAction={() => router.push("/worker/profile")}
              />
            )
          }
        />
      )}

      {subTab === "my_requests" && (
        <FlatList
          data={myJobsQ.isLoading ? [] : myJobsQ.data?.items ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 112 }}
          refreshControl={
            <RefreshControl
              refreshing={manualRefreshing}
              onRefresh={() => runManualRefresh(() => myJobsQ.refetch())}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                tapHaptic("light");
                router.push(`/job/${item.id}`);
              }}
              style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}
            >
              <Card>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Badge
                    label={statusLabelText(item.status, locale)}
                    tone={item.status === "open" ? "ok" : item.status === "cancelled" ? "bad" : "violet"}
                  />
                  <Badge label={`${item.bid_count} quote${item.bid_count === 1 ? "" : "s"}`} tone="violet" icon="chatbubble-ellipses-outline" />
                </View>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, letterSpacing: -0.2 }}>{item.title}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                  <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>
                    {item.category} · {item.area} · {formatKarachiDate(item.created_at)}
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                </View>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={
            myJobsQ.isLoading ? (
              <View style={{ gap: 12 }}>
                <SkeletonCard />
                <SkeletonCard />
              </View>
            ) : (
              <EmptyState
                icon="add-circle-outline"
                title="You haven't posted any requests yet"
                body="Post anything you need in Lahore and compare private quotes from nearby providers."
                actionLabel="Post a Request"
                onAction={() =>
                  router.push({
                    pathname: "/(tabs)/post",
                    params: { category: "", type: "service_request", nonce: String(Date.now()) },
                  })
                }
              />
            )
          }
        />
      )}

      {subTab === "bookings" && (
        <FlatList
          data={bookingsQ.isLoading ? [] : bookingsQ.data?.items ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 112 }}
          refreshControl={
            <RefreshControl
              refreshing={manualRefreshing}
              onRefresh={() => runManualRefresh(() => bookingsQ.refetch())}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => {
                tapHaptic("light");
                router.push(`/job/${item.job_id}`);
              }}
              style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}
            >
              <Card>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Badge
                    label={statusLabelText(item.status, locale)}
                    tone={item.status === "completed" ? "ok" : item.status === "disputed" ? "bad" : "violet"}
                  />
                  <Text style={{ color: colors.primary, fontWeight: "900", fontSize: 16 }}>{formatPkr(item.amount)}</Text>
                </View>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16, letterSpacing: -0.2 }}>{item.title}</Text>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Ionicons name="person-circle-outline" size={16} color={colors.textMuted} />
                    <Text style={{ color: colors.textMuted, fontSize: 12.5, fontWeight: "600" }}>
                      {item.customer_id === user.id
                        ? `Provider: ${item.worker_name || "Service Provider"}`
                        : `Customer: ${item.customer_name || "Customer"}`}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                </View>
              </Card>
            </Pressable>
          )}
          ListEmptyComponent={
            bookingsQ.isLoading ? (
              <View style={{ gap: 12 }}>
                <SkeletonCard />
              </View>
            ) : (
              <EmptyState
                icon="calendar-outline"
                title="No bookings yet"
                body="When you accept a quote or get hired for a Lahore request, your active booking appears here."
              />
            )
          }
        />
      )}

      {subTab === "my_quotes" && (
        <FlatList
          data={myBidsQ.isLoading ? [] : myBidsQ.data?.items ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 112 }}
          refreshControl={
            <RefreshControl
              refreshing={manualRefreshing}
              onRefresh={() => runManualRefresh(() => myBidsQ.refetch())}
              tintColor={colors.primary}
            />
          }
          renderItem={({ item }) => (
            <Card>
              <Pressable
                onPress={() => {
                  tapHaptic("light");
                  router.push(`/job/${item.job_id}`);
                }}
                style={{ gap: 6 }}
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Badge
                    label={statusLabelText(item.status, locale)}
                    tone={item.status === "accepted" ? "ok" : item.status === "active" ? "violet" : "neutral"}
                  />
                  <Text style={{ color: colors.primary, fontWeight: "900", fontSize: 16 }}>{formatPkr(item.amount)}</Text>
                </View>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15.5, letterSpacing: -0.2 }}>
                  {item.title}
                </Text>
              </Pressable>
              {item.status === "active" && (
                <Button label="Withdraw Quote" variant="ghost" size="sm" onPress={() => handleWithdraw(item.id)} />
              )}
            </Card>
          )}
          ListEmptyComponent={
            myBidsQ.isLoading ? (
              <View style={{ gap: 12 }}>
                <SkeletonCard />
              </View>
            ) : (
              <EmptyState
                icon="document-text-outline"
                title="No quotes sent yet"
                body="Browse matching nearby requests and submit your competitive PKR quote for free."
                actionLabel="Browse Nearby Work"
                onAction={() => setSubTab("find_work")}
              />
            )
          }
        />
      )}
    </View>
  );
}
