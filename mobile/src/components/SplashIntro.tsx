import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

/**
 * Full-bleed branded Royal Violet launch intro (~1.5s) that runs while bootstrap
 * and custom fonts hydrate underneath, then clears its foreground mark completely
 * BEFORE lifting the purple backdrop so no logo ever lingers over the next screen.
 */
export function SplashIntro({ ready, fontsLoaded }: { ready: boolean; fontsLoaded: boolean }) {
  const [visible, setVisible] = useState(true);
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);
  const [maxWaitElapsed, setMaxWaitElapsed] = useState(false);
  const [isDismissing, setIsDismissing] = useState(false);

  const containerOpacity = useRef(new Animated.Value(1)).current;
  const contentOpacity = useRef(new Animated.Value(1)).current;
  const contentTranslate = useRef(new Animated.Value(0)).current;
  const contentScale = useRef(new Animated.Value(1)).current;

  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.84)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslate = useRef(new Animated.Value(12)).current;
  const tagOpacity = useRef(new Animated.Value(0)).current;
  const tagTranslate = useRef(new Animated.Value(10)).current;
  const dismissing = useRef(false);

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 7,
          tension: 70,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(titleTranslate, {
          toValue: 0,
          duration: 280,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(tagOpacity, {
          toValue: 1,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(tagTranslate, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    const minTimer = setTimeout(() => setMinTimeElapsed(true), 1500);
    // Hard fail-safe cap so slow/offline networks can never trap the user on the splash screen
    const maxTimer = setTimeout(() => setMaxWaitElapsed(true), 3500);
    return () => {
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
    };
  }, [logoOpacity, logoScale, titleOpacity, titleTranslate, tagOpacity, tagTranslate]);

  useEffect(() => {
    const canDismiss = (minTimeElapsed && ready && fontsLoaded) || maxWaitElapsed;
    if (!canDismiss || dismissing.current) return;

    // Wait one short frame so any route redirect (e.g. /welcome) has painted underneath
    const settleTimer = setTimeout(() => {
      if (dismissing.current) return;
      dismissing.current = true;
      setIsDismissing(true);
      Animated.parallel([
        // Beat 1 (0–160ms): Logo, wordmark & tagline exit completely first
        Animated.timing(contentOpacity, {
          toValue: 0,
          duration: 160,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(contentTranslate, {
          toValue: -12,
          duration: 160,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(contentScale, {
          toValue: 0.94,
          duration: 160,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        // Beat 2 (95–305ms): Empty purple backdrop lifts cleanly after logo is gone
        Animated.sequence([
          Animated.delay(95),
          Animated.timing(containerOpacity, {
            toValue: 0,
            duration: 210,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]),
      ]).start(() => setVisible(false));
    }, 40);

    return () => clearTimeout(settleTimer);
  }, [minTimeElapsed, maxWaitElapsed, ready, fontsLoaded, containerOpacity, contentOpacity, contentTranslate, contentScale]);

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents={isDismissing ? "none" : "auto"}
      needsOffscreenAlphaCompositing
      renderToHardwareTextureAndroid
      style={[
        StyleSheet.absoluteFill,
        {
          zIndex: 9999,
          opacity: containerOpacity,
        },
      ]}
    >
      <LinearGradient
        colors={["#2E1065", "#5B21B6", "#7C3AED"]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={styles.container}
      >
        {/* Subtle ambient geometric light rings */}
        <View pointerEvents="none" style={styles.orbTop} />
        <View pointerEvents="none" style={styles.orbBottom} />

        {/* Foreground brand group — exits completely before the backdrop fades */}
        <Animated.View
          needsOffscreenAlphaCompositing
          renderToHardwareTextureAndroid
          style={[
            styles.center,
            {
              opacity: contentOpacity,
              transform: [{ translateY: contentTranslate }, { scale: contentScale }],
            },
          ]}
        >
          <Animated.View
            style={[
              styles.logoHalo,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <View style={styles.logoFrame}>
              <Image
                source={require("../../assets/logo.png")}
                style={styles.logoImage}
                resizeMode="cover"
                fadeDuration={0}
              />
            </View>
          </Animated.View>

          <Animated.Text
            style={[
              styles.wordmark,
              {
                opacity: titleOpacity,
                transform: [{ translateY: titleTranslate }],
                fontFamily: fontsLoaded ? "BricolageGrotesque_800ExtraBold" : undefined,
              },
            ]}
          >
            madadgaar
          </Animated.Text>

          <Animated.View
            style={[
              styles.taglineRow,
              {
                opacity: tagOpacity,
                transform: [{ translateY: tagTranslate }],
              },
            ]}
          >
            <View style={styles.emeraldDot} />
            <Text style={styles.tagline}>Har kaam, aasaan.</Text>
          </Animated.View>
        </Animated.View>

        <Animated.View
          style={[
            styles.footerWrap,
            {
              opacity: contentOpacity,
            },
          ]}
        >
          <Animated.Text style={[styles.footerText, { opacity: tagOpacity }]}>
            مددگار · Lahore
          </Animated.Text>
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  orbTop: {
    position: "absolute",
    top: -90,
    right: -70,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(196, 181, 253, 0.12)",
  },
  orbBottom: {
    position: "absolute",
    bottom: -110,
    left: -80,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(52, 211, 153, 0.08)",
  },
  center: {
    alignItems: "center",
    gap: 14,
  },
  logoHalo: {
    padding: 5,
    borderRadius: 33,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    marginBottom: 4,
  },
  logoFrame: {
    width: 96,
    height: 96,
    borderRadius: 28,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.3)",
  },
  logoImage: {
    width: 96,
    height: 96,
  },
  wordmark: {
    color: "#FFFFFF",
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: -1.3,
  },
  taglineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderRadius: 999,
  },
  emeraldDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#34D399",
  },
  tagline: {
    color: "#F3E8FF",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  footerWrap: {
    position: "absolute",
    bottom: 44,
  },
  footerText: {
    color: "rgba(255,255,255,0.68)",
    fontSize: 13.5,
    fontWeight: "600",
    letterSpacing: 0.4,
  },
});
