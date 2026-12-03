import React, { useCallback, useMemo, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { formatBudget, formatDistanceLabel, formatKarachiDate, formatPkr, type ApiJob } from "@shared";
import { api } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { approxDistanceFromCoords } from "@/utils/location";
import { ProviderHomeView } from "@/components/ProviderHomeView";
import {
  Badge,
  BottomSheetModal,
  Button,
  CategoryTile,
  Chip,
  EmptyState,
  Notice,
  SectionHeader,
  SegmentedControl,
  SkeletonCard,
  tapHaptic,
} from "@/components/ui";
import { getCategoryVisual, getShadow, RADII } from "@/theme/tokens";

export default function ExploreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    colors,
    isDark,
    setThemeMode,
    locale,
    user,
    categories,
    areas,
    unreadNotifications,
    appMode,
    toggleAppMode,
    userLocation,
    locating,
    locationNote,
    detectMyLocation,
    selectManualArea,
    setStrictAreaFilter,
    refreshBootstrap,
  } = useApp();

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedType, setSelectedType] = useState("all");
  const [sortBy, setSortBy] = useState<"nearest" | "newest">("nearest");
  const [examplesPref, setExamplesPref] = useState<"auto" | "show" | "hide">("hide");
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [allCatsOpen, setAllCatsOpen] = useState(false);
  const [areaSearch, setAreaSearch] = useState("");

  const strictAreaName =
    userLocation?.strictAreaFilter && userLocation.areaName ? userLocation.areaName : "all";

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["public-jobs", search, selectedCategory, strictAreaName, selectedType],
    queryFn: () =>
      api.searchJobs({
        q: search.trim() || undefined,
        category: selectedCategory,
        area: strictAreaName,
        listingType: selectedType,
        limit: 40,
      }),
    placeholderData: keepPreviousData,
  });

  const handleManualRefresh = useCallback(async () => {
    setManualRefreshing(true);
    try {
      await Promise.all([refetch(), refreshBootstrap()]);
    } finally {
      setManualRefreshing(false);
    }
  }, [refetch, refreshBootstrap]);

  // Auto-refresh whenever Explore comes back into focus so Web <-> Mobile listings stay live
  useFocusEffect(
    useCallback(() => {
      void refetch();
      if (categories.length === 0 || areas.length === 0) {
        void refreshBootstrap();
      }
    }, [refetch, refreshBootstrap, categories.length, areas.length]),
  );

  const areaCoordMap = useMemo(() => {
    const map = new Map<string, { lat: number; lng: number }>();
    for (const a of areas) {
      if (typeof a.lat === "number" && typeof a.lng === "number") {
        map.set(a.name.toLowerCase(), { lat: a.lat, lng: a.lng });
      }
    }
    return map;
  }, [areas]);

  const enrichWithDistance = (items: ApiJob[]): (ApiJob & { _distKm: number | null })[] => {
    const uLat = userLocation?.lat;
    const uLng = userLocation?.lng;
    const enriched = items.map((j) => {
      const coords = areaCoordMap.get((j.area || "").toLowerCase());
      const distKm = approxDistanceFromCoords(uLat, uLng, coords?.lat, coords?.lng);
      return { ...j, _distKm: distKm };
    });
    if (sortBy === "nearest" && typeof uLat === "number" && typeof uLng === "number") {
      return enriched.sort((a, b) => (a._distKm ?? 999) - (b._distKm ?? 999));
    }
    return enriched;
  };

  const allItems = useMemo(() => data?.items ?? [], [data]);
  const realItems = useMemo(() => allItems.filter((j) => !j.is_demo), [allItems]);
  const demoItems = useMemo(() => allItems.filter((j) => j.is_demo), [allItems]);
  const showingExamples =
    examplesPref === "show" || (examplesPref === "auto" && realItems.length === 0 && demoItems.length > 0);
  const isSampleFallback = examplesPref === "auto" && realItems.length === 0 && demoItems.length > 0;
  const visibleItems = useMemo(
    () => enrichWithDistance(showingExamples ? [...realItems, ...demoItems] : realItems),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [realItems, demoItems, showingExamples, userLocation?.lat, userLocation?.lng, sortBy, areaCoordMap],
  );

  const topCategories = useMemo(() => categories.slice(0, 7), [categories]);
  const activeFilterCount = (strictAreaName !== "all" ? 1 : 0) + (selectedType !== "all" ? 1 : 0);
  const filteredAreas = useMemo(() => {
    const q = areaSearch.trim().toLowerCase();
    return q ? areas.filter((a) => a.name.toLowerCase().includes(q)) : areas;
  }, [areas, areaSearch]);

  const activeCategoryObj = useMemo(
    () => categories.find((c) => c.slug === selectedCategory) || null,
    [categories, selectedCategory],
  );

  const toggleQuickTheme = () => {
    tapHaptic("light");
    void setThemeMode(isDark ? "light" : "dark");
  };

  if (user?.is_worker && appMode === "provider") {
    return <ProviderHomeView />;
  }

  const renderJobCard = ({ item }: { item: ApiJob & { _distKm?: number | null } }) => {
    const isOffer = item.listing_type === "service_offer";
    const isGig = item.listing_type === "job_opportunity";
    const visual = getCategoryVisual(item.category);
    const accentBarColor = item.asap ? colors.warn : isOffer ? colors.ok : colors.primary;
    const distBadge = formatDistanceLabel(item._distKm ?? item.approx_distance_km, locale);
    const priceLabel =
      item.price && item.price > 0
        ? `${formatPkr(item.price)}${item.pricing_model === "negotiable" ? " · Neg" : ""}`
        : formatBudget(item.budget_min, item.budget_max);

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
        {/* Sleek Left Accent Bar */}
        <View style={{ width: 4, backgroundColor: accentBarColor }} />

        <View style={{ flex: 1, padding: 15, gap: 10 }}>
          {/* Top Row: Category Icon + Type + Price */}
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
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
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap", flex: 1 }}>
                <Badge
                  label={isOffer ? "Service Offered" : isGig ? "Local Gig" : "Help Needed"}
                  tone={isOffer ? "ok" : isGig ? "info" : "violet"}
                />
                {distBadge ? <Badge label={distBadge} tone="ok" icon="navigate" /> : null}
                {item.asap ? <Badge label="Urgent" tone="warn" icon="flash" /> : null}
                {item.is_demo ? <Badge label="DEMO" tone="warn" /> : null}
              </View>
            </View>
            <View
              style={{
                backgroundColor: colors.primarySoft,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: RADII.xs + 2,
                borderWidth: 1,
                borderColor: colors.primaryBorder,
              }}
            >
              <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 13 }}>{priceLabel}</Text>
            </View>
          </View>

          {/* Title & Snippet */}
          <View style={{ gap: 4 }}>
            <Text
              style={{ color: colors.text, fontWeight: "800", fontSize: 16, lineHeight: 22, letterSpacing: -0.25 }}
              numberOfLines={2}
            >
              {item.title}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 19 }} numberOfLines={2}>
              {item.description}
            </Text>
          </View>

          {/* Clean Metadata Footer */}
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingTop: 10,
              borderTopWidth: 1,
              borderTopColor: colors.border,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, flexWrap: "wrap" }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Ionicons name="location-outline" size={14} color={colors.textMuted} />
                <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "600" }}>{item.area}</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Ionicons name="chatbubble-ellipses-outline" size={13} color={colors.textMuted} />
                <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: "600" }}>
                  {isOffer
                    ? "Direct inquiry"
                    : item.bid_count === 0
                    ? "Be first to quote"
                    : `${item.bid_count} quote${item.bid_count === 1 ? "" : "s"}`}
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                <Ionicons name="time-outline" size={13} color={colors.textMuted} />
                <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{formatKarachiDate(item.created_at)}</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.primary} />
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Custom Branded Top Header */}
      <View
        style={{
          paddingTop: Math.max(insets.top, 12) + 6,
          paddingBottom: 12,
          paddingHorizontal: 16,
          backgroundColor: colors.surface,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          gap: 12,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
          {/* Brand Mark + Location Pill */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1 }}>
            <View
              style={[
                {
                  width: 42,
                  height: 42,
                  borderRadius: 13,
                  overflow: "hidden",
                },
                getShadow("sm", isDark),
              ]}
            >
              <Image
                source={require("../../../assets/logo.png")}
                style={{ width: 42, height: 42 }}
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
                {locale === "ur" ? "مددگار لاہور" : "madadgaar"}
              </Text>
              <Pressable
                onPress={() => {
                  tapHaptic("selection");
                  setLocationOpen(true);
                }}
                style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 1 }}
              >
                <Ionicons
                  name={locating ? "locate" : "location"}
                  size={12.5}
                  color={userLocation?.source === "gps" ? colors.ok : colors.primary}
                />
                <Text style={{ color: colors.primary, fontSize: 12, fontWeight: "700" }} numberOfLines={1}>
                  {locating
                    ? "Detecting Lahore area…"
                    : userLocation?.areaName
                    ? `${userLocation.areaName}, Lahore`
                    : "All Lahore"}
                </Text>
                <Ionicons name="chevron-down" size={13} color={colors.primary} />
              </Pressable>
            </View>
          </View>

          {/* Header Quick Actions */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            {user?.is_worker && (
              <Pressable
                onPress={() => {
                  tapHaptic("medium");
                  void toggleAppMode();
                }}
                style={{
                  height: 38,
                  paddingHorizontal: 10,
                  borderRadius: 12,
                  backgroundColor: colors.okSoft,
                  borderWidth: 1,
                  borderColor: colors.okBorder,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Ionicons name="briefcase" size={14} color={colors.ok} />
                <Text style={{ color: colors.ok, fontWeight: "800", fontSize: 12 }}>Earn</Text>
              </Pressable>
            )}
            <Pressable
              onPress={toggleQuickTheme}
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

        {/* Elevated Search Bar + Filter Button */}
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: RADII.sm + 2,
              paddingHorizontal: 13,
              height: 46,
              gap: 9,
            }}
          >
            <Ionicons name="search" size={18} color={colors.primary} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={
                locale === "ur"
                  ? "مہندی، درزی، ٹیوشن، صفائی، شفٹنگ..."
                  : "Search mehndi, darzi, tutor, shifting, AC..."
              }
              placeholderTextColor={colors.placeholder}
              style={{ flex: 1, color: colors.text, fontSize: 14.5 }}
            />
            {search ? (
              <Pressable onPress={() => setSearch("")}>
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            onPress={() => {
              tapHaptic("light");
              setFilterOpen(true);
            }}
            style={{
              height: 46,
              width: 46,
              borderRadius: RADII.sm + 2,
              backgroundColor: activeFilterCount > 0 ? colors.primary : colors.surfaceSubtle,
              borderColor: activeFilterCount > 0 ? colors.primary : colors.border,
              borderWidth: 1,
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
            }}
          >
            <Ionicons name="options-outline" size={20} color={activeFilterCount > 0 ? "#ffffff" : colors.primary} />
            {activeFilterCount > 0 && (
              <View
                style={{
                  position: "absolute",
                  top: -4,
                  right: -4,
                  minWidth: 18,
                  height: 18,
                  borderRadius: 9,
                  backgroundColor: colors.ok,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 2,
                  borderColor: colors.surface,
                }}
              >
                <Text style={{ color: "#ffffff", fontSize: 10, fontWeight: "800" }}>{activeFilterCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <FlatList
        data={isLoading ? [] : visibleItems}
        keyExtractor={(item) => item.id}
        renderItem={renderJobCard}
        contentContainerStyle={{ padding: 15, gap: 13, paddingBottom: 112 }}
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
          <View style={{ gap: 16, marginBottom: 4 }}>
            {/* Royal Violet Gradient Hero Spotlight */}
            <LinearGradient
              colors={colors.gradientHero}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                {
                  borderRadius: RADII.lg,
                  padding: 18,
                  gap: 10,
                  overflow: "hidden",
                  position: "relative",
                },
                getShadow("glow", isDark),
              ]}
            >
              {/* Subtle geometric glow accents */}
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  right: -28,
                  top: -28,
                  width: 120,
                  height: 120,
                  borderRadius: 60,
                  backgroundColor: "rgba(255,255,255,0.1)",
                }}
              />
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  right: 36,
                  bottom: -44,
                  width: 96,
                  height: 96,
                  borderRadius: 48,
                  backgroundColor: "rgba(255,255,255,0.07)",
                }}
              />

              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                    backgroundColor: "rgba(255,255,255,0.18)",
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: RADII.pill,
                  }}
                >
                  <Ionicons name="shield-checkmark" size={12} color="#A7F3D0" />
                  <Text style={{ color: "#FFFFFF", fontSize: 11, fontWeight: "700" }}>
                    {locale === "ur" ? "لاہور مقامی سروسز · پرائیویٹ ایڈریس" : "Lahore Local Pros · Address Private"}
                  </Text>
                </View>
              </View>

              <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 19, lineHeight: 25, letterSpacing: -0.35 }}>
                {user
                  ? locale === "ur"
                    ? `خوش آمدید ${user.display_name || ""} — آج کس کام میں مدد چاہیے؟`
                    : `Hi ${user.display_name?.split(" ")[0] || "there"}, what do you need in Lahore?`
                  : locale === "ur"
                  ? "لاہور میں کسی بھی کام کے لیے مفت درخواست پوسٹ کریں"
                  : "Anything you need in Lahore — quoted by locals."}
              </Text>

              <Text style={{ color: "rgba(255,255,255,0.84)", fontSize: 13, lineHeight: 18.5 }}>
                {locale === "ur"
                  ? "مہندی، درزی، صفائی، ٹیوشن، شفٹنگ یا مرمت — قریبی کاریگر پرائیویٹ ریٹ بھیجیں گے۔"
                  : "Salon, mehndi, maids, darzi, tuition, shifting, events & repairs. Exact address stays private until you hire."}
              </Text>

              <View style={{ flexDirection: "row", gap: 9, marginTop: 4 }}>
                <Pressable
                  onPress={() => {
                    tapHaptic("medium");
                    router.push({
                      pathname: "/(tabs)/post",
                      params: { category: "", type: "service_request", nonce: String(Date.now()) },
                    });
                  }}
                  style={({ pressed }) => ({
                    flex: 1,
                    backgroundColor: "#FFFFFF",
                    borderRadius: RADII.sm,
                    paddingVertical: 11,
                    paddingHorizontal: 14,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  })}
                >
                  <Ionicons name="add-circle" size={17} color="#5B21B6" />
                  <Text style={{ color: "#5B21B6", fontWeight: "800", fontSize: 13.5 }}>
                    {locale === "ur" ? "درخواست پوسٹ کریں" : "Post a Request"}
                  </Text>
                </Pressable>

                {!user ? (
                  <Pressable
                    onPress={() => {
                      tapHaptic("light");
                      router.push("/(auth)/login");
                    }}
                    style={({ pressed }) => ({
                      backgroundColor: "rgba(255,255,255,0.16)",
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.3)",
                      borderRadius: RADII.sm,
                      paddingVertical: 11,
                      paddingHorizontal: 15,
                      alignItems: "center",
                      justifyContent: "center",
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                    })}
                  >
                    <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13.5 }}>
                      {locale === "ur" ? "سائن ان" : "Sign In"}
                    </Text>
                  </Pressable>
                ) : user.is_worker ? (
                  <Pressable
                    onPress={() => {
                      tapHaptic("light");
                      router.push("/(tabs)/activity");
                    }}
                    style={({ pressed }) => ({
                      backgroundColor: "rgba(255,255,255,0.16)",
                      borderWidth: 1,
                      borderColor: "rgba(255,255,255,0.3)",
                      borderRadius: RADII.sm,
                      paddingVertical: 11,
                      paddingHorizontal: 14,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                    })}
                  >
                    <Ionicons name="navigate" size={14} color="#FFFFFF" />
                    <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 13 }}>Nearby Work</Text>
                  </Pressable>
                ) : null}
              </View>
            </LinearGradient>

            {/* Visual 2x4 Category Grid */}
            <View style={{ gap: 10 }}>
              <SectionHeader
                title={locale === "ur" ? "مقبول کیٹیگریز" : "Browse Services"}
                actionLabel={selectedCategory !== "all" ? "Clear filter" : `All ${categories.length || 16} →`}
                onAction={() => {
                  if (selectedCategory !== "all") setSelectedCategory("all");
                  else setAllCatsOpen(true);
                }}
              />

              <View style={{ gap: 9 }}>
                <View style={{ flexDirection: "row", gap: 9 }}>
                  {topCategories.slice(0, 4).map((c) => {
                    const v = getCategoryVisual(c.slug);
                    return (
                      <CategoryTile
                        key={c.id}
                        label={locale === "ur" ? (c.name_ur || v.shortLabelUr) : (c.name || v.shortLabel)}
                        icon={v.icon}
                        tintColor={v.color}
                        tintBg={isDark ? v.bgDark : v.bgLight}
                        active={selectedCategory === c.slug}
                        onPress={() => setSelectedCategory(selectedCategory === c.slug ? "all" : c.slug)}
                      />
                    );
                  })}
                </View>
                <View style={{ flexDirection: "row", gap: 9 }}>
                  {topCategories.slice(4, 7).map((c) => {
                    const v = getCategoryVisual(c.slug);
                    return (
                      <CategoryTile
                        key={c.id}
                        label={locale === "ur" ? (c.name_ur || v.shortLabelUr) : (c.name || v.shortLabel)}
                        icon={v.icon}
                        tintColor={v.color}
                        tintBg={isDark ? v.bgDark : v.bgLight}
                        active={selectedCategory === c.slug}
                        onPress={() => setSelectedCategory(selectedCategory === c.slug ? "all" : c.slug)}
                      />
                    );
                  })}
                  <CategoryTile
                    label={locale === "ur" ? "تمام 16" : "All 16"}
                    icon="apps"
                    tintColor={colors.primary}
                    tintBg={colors.primarySoft}
                    active={selectedCategory !== "all" && !topCategories.some((t) => t.slug === selectedCategory)}
                    onPress={() => setAllCatsOpen(true)}
                  />
                </View>
              </View>
            </View>

            {/* Active Category Banner */}
            {activeCategoryObj && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  backgroundColor: colors.primarySoft,
                  borderColor: colors.primaryBorder,
                  borderWidth: 1,
                  borderRadius: RADII.sm,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  gap: 8,
                }}
              >
                <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 13, flex: 1 }} numberOfLines={1}>
                  Showing: {activeCategoryObj.name}
                </Text>
                <Button
                  label="Post in category"
                  size="sm"
                  onPress={() =>
                    router.push({
                      pathname: "/(tabs)/post",
                      params: { category: activeCategoryObj.slug, nonce: String(Date.now()) },
                    })
                  }
                />
              </View>
            )}

            {/* Instant Feed Mode Segmented Switcher */}
            <SegmentedControl
              value={selectedType}
              onChange={setSelectedType}
              options={[
                { value: "all", label: "All" },
                { value: "service_request", label: "Requests" },
                { value: "service_offer", label: "Services" },
                { value: "job_opportunity", label: "Gigs" },
              ]}
            />

            {/* Results Count + Nearest Sort + Examples Toggle */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15, letterSpacing: -0.2 }}>
                  {visibleItems.length}{" "}
                  {isSampleFallback
                    ? locale === "ur" ? "مثالیں" : "Sample Listings"
                    : selectedType === "service_request"
                    ? locale === "ur" ? "لائیو درخواستیں" : "Open Requests"
                    : selectedType === "service_offer"
                    ? locale === "ur" ? "سروس آفرز" : "Service Offers"
                    : selectedType === "job_opportunity"
                    ? locale === "ur" ? "مقامی گگز" : "Local Gigs"
                    : locale === "ur" ? "لاہور اشتہارات" : "Lahore Listings"}
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                {typeof userLocation?.lat === "number" && (
                  <Pressable
                    onPress={() => {
                      tapHaptic("selection");
                      setSortBy((s) => (s === "nearest" ? "newest" : "nearest"));
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      backgroundColor: colors.primarySoft,
                      borderColor: colors.primaryBorder,
                      borderWidth: 1,
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: RADII.pill,
                    }}
                  >
                    <Ionicons name={sortBy === "nearest" ? "navigate" : "time-outline"} size={12} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 11.5 }}>
                      {sortBy === "nearest" ? "Nearest" : "Newest"}
                    </Text>
                  </Pressable>
                )}
                {demoItems.length > 0 && (
                  <Pressable
                    onPress={() => {
                      tapHaptic("selection");
                      setExamplesPref(showingExamples ? "hide" : "show");
                    }}
                  >
                    <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 12.5 }}>
                      {showingExamples ? "Hide examples" : `Examples (${demoItems.length})`}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
            {isSampleFallback && (
              <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>
                {locale === "ur"
                  ? "لاہور کی مثالیں دکھائی جا رہی ہیں — آپ کی لائیو پوسٹ فوراً یہاں نظر آئے گی۔"
                  : "Previewing sample Lahore listings — live ads posted on mobile or web appear here automatically."}
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <View style={{ gap: 12 }}>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : (() => {
            const hasExamples = demoItems.length > 0 && !showingExamples;
            const emptyMeta =
              selectedType === "service_offer"
                ? {
                    icon: "sparkles-outline" as const,
                    title: locale === "ur" ? "ابھی کوئی سروس آفر موجود نہیں" : "No service offers listed here yet",
                    body:
                      locale === "ur"
                        ? "30 سیکنڈ میں اپنی ضرورت پوسٹ کریں — قریبی لاہور کاریگر آپ کو خود پرائیویٹ ریٹ بھیجیں گے۔"
                        : "Tell us what you need in 30 seconds — nearby Lahore pros will send you private quotes directly.",
                    cta: "Post a Request",
                    postType: "service_request",
                  }
                : selectedType === "job_opportunity"
                ? {
                    icon: "briefcase-outline" as const,
                    title: locale === "ur" ? "ابھی کوئی مقامی گگ موجود نہیں" : "No local gigs posted here yet",
                    body:
                      locale === "ur"
                        ? "ملازمہ، ڈرائیور، ٹیوٹر یا پارٹ ٹائم مدد چاہیے؟ مقامی گگ پوسٹ کریں اور پرائیویٹ آفرز حاصل کریں۔"
                        : "Hiring a maid, driver, tutor, or part-time helper in Lahore? Post a gig to receive private pitches.",
                    cta: "Post a Local Gig",
                    postType: "job_opportunity",
                  }
                : selectedType === "service_request"
                ? {
                    icon: "megaphone-outline" as const,
                    title: locale === "ur" ? "ابھی کوئی لائیو درخواست موجود نہیں" : "No open requests here yet",
                    body:
                      locale === "ur"
                        ? "لاہور میں مدد چاہیے؟ 30 سیکنڈ میں درخواست پوسٹ کریں اور قریبی کاریگروں کے ریٹ موازنہ کریں۔"
                        : "Need help in Lahore? Post a request in 30 seconds and compare private quotes from nearby pros.",
                    cta: "Post a Request",
                    postType: "service_request",
                  }
                : {
                    icon: "compass-outline" as const,
                    title: locale === "ur" ? "ابھی کوئی لائیو اشتہار موجود نہیں" : "No live Lahore listings yet",
                    body:
                      locale === "ur"
                        ? "اپنے علاقے میں پہلی درخواست پوسٹ کریں — قریبی لاہور کاریگر آپ کو پرائیویٹ ریٹ بھیجیں گے۔"
                        : "Be the first in your area — post a request and nearby Lahore pros will quote privately.",
                    cta: "Post a Request",
                    postType: "service_request",
                  };

            return (
              <View style={{ gap: 10 }}>
                <EmptyState
                  icon={emptyMeta.icon}
                  title={emptyMeta.title}
                  body={emptyMeta.body}
                  actionLabel={hasExamples ? `Preview examples (${demoItems.length})` : emptyMeta.cta}
                  onAction={() => {
                    if (hasExamples) {
                      setExamplesPref("show");
                    } else {
                      router.push({
                        pathname: "/(tabs)/post",
                        params: {
                          type: emptyMeta.postType,
                          category: selectedCategory !== "all" ? selectedCategory : "",
                          nonce: String(Date.now()),
                        },
                      });
                    }
                  }}
                />
                {selectedType === "service_offer" && (
                  <Pressable
                    onPress={() => {
                      tapHaptic("light");
                      router.push({
                        pathname: "/(tabs)/post",
                        params: {
                          type: "service_offer",
                          category: selectedCategory !== "all" ? selectedCategory : "",
                          nonce: String(Date.now()),
                        },
                      });
                    }}
                    style={{ alignSelf: "center", paddingVertical: 6, paddingHorizontal: 12 }}
                  >
                    <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: "600" }}>
                      Offer a service yourself?{" "}
                      <Text style={{ color: colors.ok, fontWeight: "800" }}>Post a service offer →</Text>
                    </Text>
                  </Pressable>
                )}
              </View>
            );
          })()
        }
      />

      {/* All 16 Categories Picker Sheet */}
      <BottomSheetModal visible={allCatsOpen} title="All Lahore Categories" onClose={() => setAllCatsOpen(false)}>
        <View style={{ gap: 8 }}>
          <Pressable
            onPress={() => {
              tapHaptic("selection");
              setSelectedCategory("all");
              setAllCatsOpen(false);
            }}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              padding: 12,
              borderRadius: RADII.sm,
              backgroundColor: selectedCategory === "all" ? colors.primarySoft : colors.surfaceSubtle,
              borderWidth: 1,
              borderColor: selectedCategory === "all" ? colors.primary : colors.border,
            }}
          >
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 11,
                backgroundColor: colors.primary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="apps" size={18} color="#ffffff" />
            </View>
            <Text style={{ color: colors.text, fontWeight: "700", fontSize: 14.5, flex: 1 }}>All Categories</Text>
            {selectedCategory === "all" && <Ionicons name="checkmark-circle" size={20} color={colors.primary} />}
          </Pressable>

          {categories.map((c) => {
            const v = getCategoryVisual(c.slug);
            const active = selectedCategory === c.slug;
            return (
              <Pressable
                key={c.id}
                onPress={() => {
                  tapHaptic("selection");
                  setSelectedCategory(c.slug);
                  setAllCatsOpen(false);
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

      {/* Dedicated GPS & Lahore Area Location Sheet */}
      <BottomSheetModal visible={locationOpen} title="Your Lahore Location" onClose={() => setLocationOpen(false)}>
        <Button
          label={locating ? "Detecting GPS…" : "Use My Current Location (GPS)"}
          icon="locate"
          loading={locating}
          onPress={async () => {
            const loc = await detectMyLocation({ silent: false, notify: true });
            if (loc) setLocationOpen(false);
          }}
        />

        {locationNote ? <Notice tone={userLocation?.source === "gps" ? "ok" : "violet"} body={locationNote} /> : null}

        {userLocation?.areaName && (
          <View style={{ gap: 6 }}>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13.5 }}>Feed Distance Mode</Text>
            <SegmentedControl
              value={userLocation.strictAreaFilter ? "strict" : "nearby"}
              onChange={(v) => {
                void setStrictAreaFilter(v === "strict");
              }}
              options={[
                { value: "nearby", label: "All Lahore (Nearest First)" },
                { value: "strict", label: `Only ${userLocation.areaName}` },
              ]}
            />
          </View>
        )}

        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 13.5 }}>Or Pick a Lahore Neighbourhood</Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: RADII.sm,
              paddingHorizontal: 12,
              height: 42,
              gap: 8,
            }}
          >
            <Ionicons name="search" size={16} color={colors.textMuted} />
            <TextInput
              value={areaSearch}
              onChangeText={setAreaSearch}
              placeholder="Search Gulberg, DHA, Johar Town..."
              placeholderTextColor={colors.placeholder}
              style={{ flex: 1, color: colors.text, fontSize: 14 }}
            />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Chip
              label="All Lahore"
              active={!userLocation?.areaName}
              onPress={() => {
                void selectManualArea(null, false);
                setLocationOpen(false);
              }}
            />
            {filteredAreas.map((a) => (
              <Chip
                key={a.id}
                label={a.name}
                active={userLocation?.areaId === a.id}
                onPress={() => {
                  void selectManualArea(a, false);
                  setLocationOpen(false);
                }}
              />
            ))}
          </View>
        </View>
      </BottomSheetModal>

      {/* Area & Listing Type Filter Bottom Sheet */}
      <BottomSheetModal visible={filterOpen} title="Filter Lahore Listings" onClose={() => setFilterOpen(false)}>
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>Listing Type</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {[
              { id: "all", label: "All Listings" },
              { id: "service_request", label: "Help Needed" },
              { id: "service_offer", label: "Services Offered" },
              { id: "job_opportunity", label: "Local Jobs & Gigs" },
            ].map((t) => (
              <Chip key={t.id} label={t.label} active={selectedType === t.id} onPress={() => setSelectedType(t.id)} />
            ))}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>Lahore Neighbourhood</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Chip
              label="All Lahore"
              active={strictAreaName === "all"}
              onPress={() => {
                void selectManualArea(null, false);
              }}
            />
            {areas.map((a) => (
              <Chip
                key={a.id}
                label={a.name}
                active={strictAreaName === a.name}
                onPress={() => {
                  void selectManualArea(a, true);
                }}
              />
            ))}
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
          <Button
            label="Reset"
            variant="secondary"
            onPress={() => {
              void selectManualArea(null, false);
              setSelectedType("all");
              setSelectedCategory("all");
              setSearch("");
              setAreaSearch("");
              setFilterOpen(false);
            }}
            style={{ flex: 1 }}
          />
          <Button label="Apply Filters" onPress={() => setFilterOpen(false)} style={{ flex: 2 }} />
        </View>
      </BottomSheetModal>
    </View>
  );
}
