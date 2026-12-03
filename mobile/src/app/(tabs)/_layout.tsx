import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useApp } from "@/context/AppContext";
import { getShadow } from "@/theme/tokens";
import { tapHaptic } from "@/components/ui";

type TabBarInput = Parameters<NonNullable<React.ComponentProps<typeof Tabs>["tabBar"]>>[0];

const CUSTOMER_TABS: Record<
  string,
  { en: string; ur: string; icon: keyof typeof Ionicons.glyphMap; iconOutline: keyof typeof Ionicons.glyphMap }
> = {
  index: { en: "Explore", ur: "لاہور", icon: "compass", iconOutline: "compass-outline" },
  activity: { en: "Requests", ur: "درخواستیں", icon: "briefcase", iconOutline: "briefcase-outline" },
  alerts: { en: "Alerts", ur: "اطلاعات", icon: "notifications", iconOutline: "notifications-outline" },
  profile: { en: "Profile", ur: "پروفائل", icon: "person", iconOutline: "person-outline" },
};

const PROVIDER_TABS: Record<
  string,
  { en: string; ur: string; icon: keyof typeof Ionicons.glyphMap; iconOutline: keyof typeof Ionicons.glyphMap }
> = {
  index: { en: "Work", ur: "کام", icon: "navigate", iconOutline: "navigate-outline" },
  activity: { en: "Quotes", ur: "ریٹس", icon: "briefcase", iconOutline: "briefcase-outline" },
  alerts: { en: "Alerts", ur: "اطلاعات", icon: "notifications", iconOutline: "notifications-outline" },
  profile: { en: "Profile", ur: "پروفائل", icon: "person", iconOutline: "person-outline" },
};

function CenteredFloatingTabBar({ state, navigateToTab, insets }: TabBarInput) {
  const router = useRouter();
  const { colors, isDark, locale, unreadNotifications, appMode } = useApp();

  const bottomOffset = Math.max(insets?.bottom ?? 0, 10) + 6;
  const tabMap = appMode === "provider" ? PROVIDER_TABS : CUSTOMER_TABS;

  const orderedNames = ["index", "activity", "post", "alerts", "profile"];
  const orderedRoutes = orderedNames
    .map((name) => state.routes.find((r) => r.name === name))
    .filter((r): r is NonNullable<typeof r> => Boolean(r));

  return (
    <View pointerEvents="box-none" style={[styles.outerWrap, { paddingBottom: bottomOffset }]}>
      {/* Soft bottom fade so cards glide smoothly beneath the floating capsule */}
      <LinearGradient
        pointerEvents="none"
        colors={[
          "transparent",
          isDark ? "rgba(11, 13, 20, 0.88)" : "rgba(247, 246, 251, 0.92)",
        ]}
        style={[styles.bottomFade, { height: bottomOffset + 64 }]}
      />

      {/* Unified Centered Floating Capsule: 2 left + Flush Royal Violet '+' Center Orb + 2 right */}
      <View
        style={[
          styles.capsule,
          {
            backgroundColor: isDark ? "rgba(22, 26, 41, 0.97)" : "rgba(255, 255, 255, 0.98)",
            borderColor: isDark ? "rgba(167, 139, 250, 0.22)" : "rgba(109, 40, 217, 0.1)",
          },
          styles.capsuleShadow,
          isDark ? styles.capsuleShadowDark : undefined,
        ]}
      >
        {orderedRoutes.map((route) => {
          const routeIndex = state.routes.findIndex((r) => r.key === route.key);
          const isFocused = state.index === routeIndex;

          if (route.name === "post") {
            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityLabel={locale === "ur" ? "درخواست پوسٹ کریں" : "Post a Request"}
                accessibilityState={isFocused ? { selected: true } : {}}
                onPress={() => {
                  tapHaptic("medium");
                  router.navigate({
                    pathname: "/(tabs)/post",
                    params: { category: "", nonce: String(Date.now()) },
                  });
                }}
                style={({ pressed }) => [
                  styles.centerOrbSlot,
                  { transform: [{ scale: pressed ? 0.91 : 1 }] },
                ]}
              >
                <View
                  style={[
                    styles.centerOrb,
                    getShadow("glow", isDark),
                    {
                      borderColor: isFocused
                        ? "#34D399"
                        : isDark
                        ? "rgba(196, 181, 253, 0.35)"
                        : "rgba(255, 255, 255, 0.9)",
                    },
                  ]}
                >
                  <LinearGradient
                    colors={isFocused ? colors.gradientHero : colors.gradientPrimary}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.centerOrbGradient}
                  >
                    <Ionicons name="add" size={28} color="#FFFFFF" />
                  </LinearGradient>
                </View>
              </Pressable>
            );
          }

          const cfg = tabMap[route.name] || {
            en: route.name,
            ur: route.name,
            icon: "ellipse" as const,
            iconOutline: "ellipse-outline" as const,
          };
          const showBadge = route.name === "alerts" && unreadNotifications > 0;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={() => {
                tapHaptic("selection");
                if (!isFocused) navigateToTab(route.key);
              }}
              style={({ pressed }) => [
                styles.tabSlot,
                {
                  backgroundColor: isFocused
                    ? isDark
                      ? "rgba(139, 92, 246, 0.2)"
                      : colors.primarySoft
                    : "transparent",
                  transform: [{ scale: pressed ? 0.93 : 1 }],
                },
              ]}
            >
              <View style={styles.iconWrap}>
                <Ionicons
                  name={isFocused ? cfg.icon : cfg.iconOutline}
                  size={21}
                  color={isFocused ? colors.primary : colors.textMuted}
                />
                {showBadge && (
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor: colors.primary,
                        borderColor: isDark ? "#161A29" : "#FFFFFF",
                      },
                    ]}
                  >
                    <Text style={styles.badgeText}>
                      {unreadNotifications > 9 ? "9+" : unreadNotifications}
                    </Text>
                  </View>
                )}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  styles.tabLabel,
                  {
                    color: isFocused ? colors.primary : colors.textMuted,
                    fontWeight: isFocused ? "800" : "600",
                  },
                ]}
              >
                {locale === "ur" ? cfg.ur : cfg.en}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { colors, locale, appMode } = useApp();

  return (
    <Tabs
      tabBar={(props) => <CenteredFloatingTabBar {...props} />}
      screenOptions={{
        headerStyle: { backgroundColor: colors.surface },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: "800", fontSize: 17 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          headerShown: false,
          title: appMode === "provider" ? "Nearby Work" : "Explore",
        }}
      />
      <Tabs.Screen
        name="activity"
        options={{
          title:
            appMode === "provider"
              ? locale === "ur"
                ? "میرے ریٹس اور بکنگز"
                : "Quotes & Bookings"
              : locale === "ur"
              ? "میری درخواستیں"
              : "Requests & Bookings",
        }}
      />
      <Tabs.Screen
        name="post"
        options={{
          title: locale === "ur" ? "پوسٹ" : "Post",
          headerTitle: locale === "ur" ? "درخواست پوسٹ کریں" : "Post a Request",
        }}
      />
      <Tabs.Screen
        name="alerts"
        options={{
          title: locale === "ur" ? "اطلاعات" : "Alerts",
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          headerShown: false,
          title: locale === "ur" ? "پروفائل" : "Profile",
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
  },
  bottomFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  capsule: {
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 7,
    paddingVertical: 5,
    gap: 3,
  },
  capsuleShadow: {
    shadowColor: "#1E1148",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 10,
  },
  capsuleShadowDark: {
    shadowColor: "#000000",
    shadowOpacity: 0.55,
  },
  tabSlot: {
    flex: 1,
    height: "100%",
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 2,
  },
  centerOrbSlot: {
    width: 58,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  centerOrb: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1.5,
    overflow: "hidden",
  },
  centerOrbGradient: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrap: {
    position: "relative",
    width: 26,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 9.5,
    fontWeight: "800",
  },
  tabLabel: {
    fontSize: Platform.OS === "ios" ? 10.5 : 11,
    letterSpacing: -0.1,
  },
});
