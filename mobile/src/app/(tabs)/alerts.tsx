import React, { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Ionicons } from "@expo/vector-icons";
import { formatKarachiDate } from "@shared";
import { api } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { Badge, Button, Card, EmptyState, SkeletonCard, tapHaptic } from "@/components/ui";
import { RADII } from "@/theme/tokens";

export default function AlertsScreen() {
  const router = useRouter();
  const { colors, user, refreshBootstrap, showToast } = useApp();

  const [manualRefreshing, setManualRefreshing] = useState(false);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["notifications"],
    queryFn: api.getNotifications,
    enabled: Boolean(user),
    refetchInterval: 20_000,
  });

  const handleManualRefresh = async () => {
    setManualRefreshing(true);
    try {
      await Promise.all([refetch(), refreshBootstrap()]);
    } finally {
      setManualRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      void refetch();
      void refreshBootstrap();
    }, [user, refetch, refreshBootstrap]),
  );

  if (!user) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, justifyContent: "center" }}>
        <EmptyState
          icon="notifications-outline"
          title="Sign in to view alerts"
          body="Get instant alerts for nearby Lahore requests, new private quotes, messages, and booking updates."
          actionLabel="Sign In / Create Account"
          onAction={() => router.push("/(auth)/login")}
        />
      </View>
    );
  }

  const items = data?.items ?? [];
  const unread = data?.unread ?? 0;

  const handleMarkAllRead = async () => {
    try {
      await api.markNotificationsRead();
      await Promise.all([refetch(), refreshBootstrap()]);
      showToast("All notifications marked as read.");
    } catch {
      showToast("Failed to mark read.", "error");
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={isLoading ? [] : items}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 112 }}
        refreshControl={
          <RefreshControl
            refreshing={manualRefreshing}
            onRefresh={() => {
              void handleManualRefresh();
            }}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          unread > 0 ? (
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
              <Badge label={`${unread} unread`} tone="violet" icon="notifications" />
              <Button label="Mark all read" variant="soft" size="sm" onPress={handleMarkAllRead} />
            </View>
          ) : undefined
        }
        renderItem={({ item }) => {
          const isUnread = !item.read_at;
          return (
            <Pressable
              onPress={() => {
                tapHaptic("light");
                if (isUnread) {
                  void api.markNotificationsRead().then(() => Promise.all([refetch(), refreshBootstrap()])).catch(() => undefined);
                }
                if (item.ref_type === "job" && item.ref_id) {
                  router.push(`/job/${item.ref_id}`);
                } else if (item.ref_type === "booking") {
                  router.push("/(tabs)/activity");
                } else if (item.type?.includes("identity") || item.type?.includes("wallet") || item.ref_type === "wallet") {
                  router.push("/worker/profile");
                } else if (item.type?.includes("appeal") || item.type?.includes("account")) {
                  router.push("/settings");
                } else {
                  router.push("/(tabs)/activity");
                }
              }}
              style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.985 : 1 }] })}
            >
              <Card
                variant={isUnread ? "tinted" : "elevated"}
                style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 14 }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 13,
                    backgroundColor: isUnread ? colors.primary : colors.surfaceSubtle,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons
                    name={item.type?.includes("message") ? "chatbubble" : item.type?.includes("bid") ? "pricetag" : "notifications"}
                    size={18}
                    color={isUnread ? "#ffffff" : colors.primary}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14.5, flex: 1 }}>{item.title}</Text>
                    {isUnread ? (
                      <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary }} />
                    ) : null}
                  </View>
                  <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 18.5 }}>{item.body}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11.5, marginTop: 2 }}>
                    {formatKarachiDate(item.created_at)}
                  </Text>
                </View>
              </Card>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          isLoading ? (
            <View style={{ gap: 10 }}>
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : (
            <EmptyState
              icon="checkmark-done-circle-outline"
              title="You're all caught up"
              body="New quotes, nearby Lahore jobs, chat messages, and booking status changes will appear here."
            />
          )
        }
      />
    </View>
  );
}
