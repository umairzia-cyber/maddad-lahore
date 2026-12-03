import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { formatKarachiDate } from "@shared";
import { api, fileAuthHeaders, fileUrl } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { Avatar, Badge, Button, Card, IdentityBadge, SkeletonCard, tapHaptic } from "@/components/ui";
import { getShadow, RADII } from "@/theme/tokens";

export default function PublicProviderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useApp();

  const { data, isLoading } = useQuery({
    queryKey: ["public-provider", id],
    queryFn: () => api.getPublicProvider(String(id)),
    enabled: Boolean(id),
  });

  if (isLoading || !data?.profile) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, paddingTop: insets.top + 20, gap: 14 }}>
        {isLoading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : (
          <Card>
            <Text style={{ color: colors.textMuted, textAlign: "center" }}>Provider profile not found.</Text>
            <Button label="Go Back" variant="secondary" onPress={() => router.back()} />
          </Card>
        )}
      </View>
    );
  }

  const p = data.profile;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 44 }}>
      {/* Branded Royal Violet Cover Header */}
      <LinearGradient
        colors={colors.gradientHero}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          paddingTop: Math.max(insets.top, 14) + 6,
          paddingBottom: 56,
          paddingHorizontal: 16,
        }}
      >
        <Pressable
          onPress={() => {
            tapHaptic("light");
            router.back();
          }}
          style={{
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: "rgba(255,255,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="arrow-back" size={20} color="#ffffff" />
        </Pressable>
      </LinearGradient>

      <View style={{ paddingHorizontal: 15, marginTop: -42, gap: 14 }}>
        {/* Identity & 3-Column KPI Card */}
        <Card style={{ alignItems: "center", paddingTop: 18, ...getShadow("md", isDark) }}>
          <View style={{ marginTop: -44 }}>
            <Avatar
              userId={p.user_id}
              name={p.display_name}
              hasAvatar={p.has_public_avatar}
              size={84}
              verified={p.identity_status === "verified"}
            />
          </View>
          <View style={{ alignItems: "center", gap: 6 }}>
            <Text style={{ color: colors.text, fontWeight: "900", fontSize: 21, letterSpacing: -0.3 }}>
              {p.display_name}
            </Text>
            <IdentityBadge status={p.identity_status} />
            {p.hide_avatar_publicly && (
              <Text style={{ color: colors.textMuted, fontSize: 12, textAlign: "center" }}>
                Photo kept private by provider choice — verified badge shown instead.
              </Text>
            )}
          </View>

          {/* 3-Column Stats Bar */}
          <View
            style={{
              flexDirection: "row",
              width: "100%",
              backgroundColor: colors.surfaceSubtle,
              borderRadius: RADII.sm + 2,
              paddingVertical: 12,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
              <Text style={{ color: colors.primary, fontWeight: "900", fontSize: 18 }}>
                {p.rep.completed_as_worker}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: "600" }}>Completed</Text>
            </View>
            <View style={{ width: 1, backgroundColor: colors.border }} />
            <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
              <Text style={{ color: colors.warn, fontWeight: "900", fontSize: 18 }}>
                {p.rep.rating_avg != null ? `★ ${p.rep.rating_avg.toFixed(1)}` : "New"}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: "600" }}>
                {p.rep.rating_count} review{p.rep.rating_count === 1 ? "" : "s"}
              </Text>
            </View>
            <View style={{ width: 1, backgroundColor: colors.border }} />
            <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
              <Text style={{ color: colors.text, fontWeight: "900", fontSize: 18 }}>
                {p.experience_years || 0}y
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: "600" }}>Experience</Text>
            </View>
          </View>

          {p.bio ? (
            <Text style={{ color: colors.textSecondary, fontSize: 14, lineHeight: 20, width: "100%" }}>{p.bio}</Text>
          ) : null}

          <View style={{ width: "100%", gap: 7 }}>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13 }}>SERVICES OFFERED</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {p.categories.map((c) => (
                <Badge key={c} label={c} tone="violet" />
              ))}
            </View>
          </View>

          <View style={{ width: "100%", gap: 7 }}>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13 }}>LAHORE AREAS COVERED</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {p.areas.map((a) => (
                <Badge key={a} label={a} icon="location" />
              ))}
            </View>
          </View>

          <Button
            label="Post a Request in Lahore"
            icon="add-circle-outline"
            onPress={() =>
              router.push({
                pathname: "/(tabs)/post",
                params: { category: "", type: "service_request", nonce: String(Date.now()) },
              })
            }
            style={{ width: "100%", marginTop: 4 }}
          />
        </Card>

        {p.photo_ids.length > 0 && (
          <Card>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15.5 }}>Work Samples & Portfolio</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {p.photo_ids.map((pid) => (
                <Image
                  key={pid}
                  source={{ uri: fileUrl(`/files/worker-photo/${pid}`), headers: fileAuthHeaders() }}
                  style={{ width: 140, height: 140, borderRadius: 14 }}
                  contentFit="cover"
                />
              ))}
            </ScrollView>
          </Card>
        )}

        <Card>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15.5 }}>
            Verified Client Reviews ({p.reviews.length})
          </Text>
          {p.reviews.length === 0 ? (
            <Text style={{ color: colors.textMuted, fontSize: 13.5 }}>No completed job reviews yet.</Text>
          ) : (
            p.reviews.map((r, idx) => (
              <View
                key={idx}
                style={{
                  padding: 13,
                  borderRadius: RADII.sm,
                  backgroundColor: colors.surfaceSubtle,
                  borderWidth: 1,
                  borderColor: colors.border,
                  gap: 5,
                }}
              >
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13.5 }}>{r.reviewer_name}</Text>
                  <Text style={{ color: colors.warn, fontWeight: "800", fontSize: 13 }}>
                    {"★".repeat(r.stars)}
                  </Text>
                </View>
                {r.comment ? <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 19 }}>{r.comment}</Text> : null}
                <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{formatKarachiDate(r.created_at)}</Text>
              </View>
            ))
          )}
        </Card>
      </View>
    </ScrollView>
  );
}
