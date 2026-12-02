import React, { useEffect, useRef } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import {
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
} from "@expo-google-fonts/bricolage-grotesque";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppProvider, useApp } from "@/context/AppContext";
import { SplashIntro } from "@/components/SplashIntro";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: 1,
    },
  },
});

function RootNavigator({ fontsLoaded }: { fontsLoaded: boolean }) {
  const { colors, isDark, ready, user, hasSeenWelcome } = useApp();
  const router = useRouter();
  const segments = useSegments();
  const redirectedWelcome = useRef(false);

  useEffect(() => {
    if (!ready || redirectedWelcome.current) return;
    if (!user && !hasSeenWelcome && segments[0] !== "welcome" && segments[0] !== "(auth)") {
      redirectedWelcome.current = true;
      router.replace("/welcome");
    }
  }, [ready, user, hasSeenWelcome, segments, router]);

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerShadowVisible: false,
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: "800", fontSize: 16 },
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="welcome" options={{ headerShown: false, animation: "fade" }} />
        <Stack.Screen name="(auth)/login" options={{ headerShown: false, presentation: "modal" }} />
        <Stack.Screen name="job/[id]" options={{ title: "Request Details" }} />
        <Stack.Screen name="chat/[jobId]" options={{ title: "Private Chat" }} />
        <Stack.Screen name="provider/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="worker/profile" options={{ title: "Provider Hub & Wallet" }} />
        <Stack.Screen name="admin/index" options={{ title: "Moderation & Admin" }} />
        <Stack.Screen name="settings/index" options={{ title: "App Settings" }} />
        <Stack.Screen name="info/index" options={{ title: "Safety, Payments & Legal" }} />
      </Stack>
      <SplashIntro ready={ready} fontsLoaded={fontsLoaded} />
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AppProvider>
          <RootNavigator fontsLoaded={fontsLoaded || Boolean(fontError)} />
        </AppProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
