import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/context/AppContext";
import { tapHaptic } from "@/components/ui";
import { getShadow, RADII } from "@/theme/tokens";

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark, locale, settings, markWelcomeSeen } = useApp();
  const isFreeLaunch = (settings?.commissionRateBps ?? 0) === 0;

  const handleChoose = async (target: "explore" | "provider" | "signin") => {
    tapHaptic("medium");
    await markWelcomeSeen();
    if (target === "explore") {
      router.replace("/(tabs)");
    } else if (target === "provider") {
      router.replace({ pathname: "/(auth)/login", params: { mode: "signup", role: "worker" } });
    } else {
      router.replace({ pathname: "/(auth)/login", params: { mode: "signin" } });
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: Math.max(insets.bottom, 20) + 16 }}>
        {/* Full-bleed Royal Violet Brand Header */}
        <LinearGradient
          colors={colors.gradientHero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            paddingTop: Math.max(insets.top, 20) + 22,
            paddingBottom: 38,
            paddingHorizontal: 22,
            borderBottomLeftRadius: 32,
            borderBottomRightRadius: 32,
            gap: 14,
            overflow: "hidden",
            position: "relative",
          }}
        >
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              right: -36,
              top: -24,
              width: 150,
              height: 150,
              borderRadius: 75,
              backgroundColor: "rgba(255,255,255,0.09)",
            }}
          />

          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 18,
                overflow: "hidden",
                borderWidth: 2,
                borderColor: "rgba(255,255,255,0.35)",
              }}
            >
              <Image
                source={require("../../assets/logo.png")}
                style={{ width: 60, height: 60 }}
                contentFit="cover"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: "#FFFFFF",
                  fontFamily: "BricolageGrotesque_800ExtraBold",
                  fontSize: 30,
                  lineHeight: 34,
                  letterSpacing: -1,
                }}
              >
                madadgaar
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <Text style={{ color: "#DDD6FE", fontSize: 13.5, fontWeight: "700" }}>
                  Har kaam, aasaan.
                </Text>
                <Text style={{ color: "rgba(221,214,254,0.6)", fontSize: 13.5, fontWeight: "700" }}>·</Text>
                <Text style={{ color: "#DDD6FE", fontSize: 13.5, fontWeight: "700" }}>
                  مددگار
                </Text>
              </View>
            </View>
          </View>

          <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 22, lineHeight: 29, letterSpacing: -0.4 }}>
            {locale === "ur"
              ? "لاہور کی اوپن لوکل سروسز مارکیٹ پلیس"
              : "Every local service in Lahore, right in your neighbourhood."}
          </Text>

          <Text style={{ color: "rgba(255,255,255,0.84)", fontSize: 13.5, lineHeight: 20 }}>
            {locale === "ur"
              ? "ہوم سیلون، مہندی، ملازمہ، درزی، ٹیوشن، شفٹنگ یا مرمت — قریبی کاریگروں سے پرائیویٹ ریٹس حاصل کریں۔"
              : "Home salon & mehndi, maids, darzi, tuition, shifting, events & repairs — compare private quotes from nearby Lahore pros."}
          </Text>
        </LinearGradient>

        {/* Cleanly Spaced Role Selection Body */}
        <View style={{ paddingHorizontal: 20, paddingTop: 24, flex: 1, justifyContent: "space-between" }}>
          <View>
            <Text
              style={{
                color: colors.textMuted,
                fontSize: 11.5,
                fontWeight: "800",
                letterSpacing: 1,
                marginBottom: 14,
              }}
            >
              CHOOSE HOW TO START
            </Text>

            <View style={{ gap: 20 }}>
              {/* Customer Path — Zero Forced Login */}
              <Pressable
                onPress={() => void handleChoose("explore")}
                style={({ pressed }) => [
                  {
                    backgroundColor: colors.surface,
                    borderRadius: RADII.lg,
                    padding: 20,
                    borderWidth: 1.5,
                    borderColor: colors.primaryBorder,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 15,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                  getShadow("md", isDark),
                ]}
              >
                <View
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 17,
                    backgroundColor: colors.primarySoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="sparkles" size={25} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ color: colors.text, fontWeight: "900", fontSize: 16.5, letterSpacing: -0.2 }}>
                    I need a service or help
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18.5 }}>
                    Browse local Lahore services & post a request — no account needed to look around.
                  </Text>
                </View>
                <Ionicons name="arrow-forward-circle" size={26} color={colors.primary} />
              </Pressable>

              {/* Service Provider Path — Guided Sign-Up + CNIC */}
              <Pressable
                onPress={() => void handleChoose("provider")}
                style={({ pressed }) => [
                  {
                    backgroundColor: colors.surface,
                    borderRadius: RADII.lg,
                    padding: 20,
                    borderWidth: 1.5,
                    borderColor: colors.okBorder,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 15,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                  getShadow("md", isDark),
                ]}
              >
                <View
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: 17,
                    backgroundColor: colors.okSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Ionicons name="briefcase" size={24} color={colors.ok} />
                </View>
                <View style={{ flex: 1, gap: 5 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <Text style={{ color: colors.text, fontWeight: "900", fontSize: 16.5, letterSpacing: -0.2 }}>
                      I offer services
                    </Text>
                    <View
                      style={{
                        backgroundColor: colors.okSoft,
                        borderColor: colors.okBorder,
                        borderWidth: 1,
                        paddingHorizontal: 8,
                        paddingVertical: 2.5,
                        borderRadius: RADII.pill,
                      }}
                    >
                      <Text style={{ color: colors.ok, fontSize: 10.5, fontWeight: "800" }}>
                        {isFreeLaunch ? "LAUNCH · 0% FEE" : "FREE TO JOIN"}
                      </Text>
                    </View>
                  </View>
                  <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18.5 }}>
                    {isFreeLaunch
                      ? "Verify CNIC in 1 min, receive nearby job alerts, and pay 0% fee during our launch."
                      : "Verify CNIC in 1 min, receive nearby Lahore job alerts, and grow your local clients."}
                  </Text>
                </View>
                <Ionicons name="arrow-forward-circle" size={26} color={colors.ok} />
              </Pressable>
            </View>

            {/* Quiet Reassurance Footer Strip */}
            <View
              style={{
                marginTop: 28,
                flexDirection: "row",
                justifyContent: "space-around",
                paddingVertical: 13,
                paddingHorizontal: 10,
                backgroundColor: colors.surfaceSubtle,
                borderRadius: RADII.md,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            >
              <View style={{ alignItems: "center", gap: 4 }}>
                <Ionicons name="shield-checkmark" size={18} color={colors.ok} />
                <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: "700" }}>CNIC Checked</Text>
              </View>
              <View style={{ alignItems: "center", gap: 4 }}>
                <Ionicons name="lock-closed" size={18} color={colors.primary} />
                <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: "700" }}>Address Private</Text>
              </View>
              <View style={{ alignItems: "center", gap: 4 }}>
                <Ionicons name="cash-outline" size={18} color={colors.ok} />
                <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: "700" }}>Direct Pay</Text>
              </View>
            </View>
          </View>

          {/* Bottom Returning User Link */}
          <Pressable
            onPress={() => void handleChoose("signin")}
            style={{ paddingTop: 22, paddingBottom: 10, alignItems: "center" }}
          >
            <Text style={{ color: colors.textMuted, fontSize: 14, fontWeight: "600" }}>
              Already have an account?{" "}
              <Text style={{ color: colors.primary, fontWeight: "800" }}>Sign in</Text>
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
