import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Alert, I18nManager, Platform, StyleSheet, Text, useColorScheme, View } from "react-native";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import * as Updates from "expo-updates";
import type { ApiArea, ApiCategory, ApiDemoAccount, ApiUser, BootstrapResponse, Locale } from "@shared";
import { api, setApiToken, setOnUnauthorized } from "@/api/client";
import {
  getHasSeenWelcome,
  getStoredAppMode,
  getStoredLocale,
  getStoredLocation,
  getStoredPushToken,
  getStoredThemeMode,
  getStoredToken,
  setHasSeenWelcome,
  setStoredAppMode,
  setStoredLocale,
  setStoredLocation,
  setStoredPushToken,
  setStoredThemeMode,
  setStoredToken,
  type StoredLocation,
} from "@/storage/secure";
import { detectNearestLahoreArea } from "@/utils/location";
import { DARK_COLORS, LIGHT_COLORS, RADII, ThemeColors } from "@/theme/tokens";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

type ThemeMode = "light" | "dark" | "system";

interface AppContextValue {
  ready: boolean;
  user: ApiUser | null;
  categories: ApiCategory[];
  areas: ApiArea[];
  unreadNotifications: number;
  features: BootstrapResponse["features"];
  settings: BootstrapResponse["settings"];
  demoAccounts: ApiDemoAccount[];
  locale: Locale;
  isRTL: boolean;
  themeMode: ThemeMode;
  colors: ThemeColors;
  isDark: boolean;
  userLocation: StoredLocation | null;
  locating: boolean;
  locationNote: string | null;
  hasSeenWelcome: boolean;
  markWelcomeSeen: () => Promise<void>;
  appMode: "customer" | "provider";
  setAppMode: (mode: "customer" | "provider") => Promise<void>;
  toggleAppMode: () => Promise<void>;
  detectMyLocation: (opts?: { silent?: boolean; notify?: boolean }) => Promise<StoredLocation | null>;
  selectManualArea: (area: ApiArea | null, strictFilter?: boolean) => Promise<void>;
  setStrictAreaFilter: (strict: boolean) => Promise<void>;
  setLocale: (next: Locale) => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  signInWithToken: (token: string, user: ApiUser) => Promise<void>;
  signOut: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  showToast: (msg: string, tone?: "ok" | "error" | "info") => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_FEATURES = {
  photoUploadsEnabled: true,
  identityUploadsEnabled: true,
  demoAccountsEnabled: false,
};

const DEFAULT_SETTINGS = {
  matchRadiusKm: 6,
  commissionRateBps: 0,
  identityPolicy: "pending_ok",
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const systemScheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<ApiUser | null>(null);
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [areas, setAreas] = useState<ApiArea[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [features, setFeatures] = useState(DEFAULT_FEATURES);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [demoAccounts, setDemoAccounts] = useState<ApiDemoAccount[]>([]);
  const [locale, setLocaleState] = useState<Locale>("en");
  const [themeMode, setThemeModeState] = useState<ThemeMode>("dark");
  const [userLocation, setUserLocation] = useState<StoredLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [hasSeenWelcome, setHasSeenWelcomeState] = useState(true);
  const [preferredMode, setPreferredModeState] = useState<"customer" | "provider" | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: "ok" | "error" | "info" } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoLocatedOnce = useRef(false);

  const showToast = useCallback((msg: string, tone: "ok" | "error" | "info" = "ok") => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ msg, tone });
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await api.bootstrap();
      setUser(data.user);
      setCategories(data.categories || []);
      setAreas(data.areas || []);
      setUnreadNotifications(data.unreadNotifications || 0);
      setFeatures(data.features || DEFAULT_FEATURES);
      setSettings(data.settings || DEFAULT_SETTINGS);
      setDemoAccounts(data.demoAccounts || []);
    } catch {
      // Keep cached state when offline
    }
  }, []);

  const detectMyLocation = useCallback(
    async (opts: { silent?: boolean; notify?: boolean } = {}): Promise<StoredLocation | null> => {
      if (Platform.OS === "web" || areas.length === 0) return null;
      setLocating(true);
      try {
        const res = await detectNearestLahoreArea(areas, { silent: opts.silent });
        if (res.ok) {
          const next: StoredLocation = {
            areaId: res.area.id,
            areaName: res.area.name,
            lat: res.lat,
            lng: res.lng,
            source: "gps",
            placeLabel: res.placeLabel,
            outsideLahoreCity: null,
            strictAreaFilter: false,
          };
          setUserLocation(next);
          setLocationNote(`Located near ${res.area.name}, Lahore`);
          await setStoredLocation(next);
          if (opts.notify) showToast(`Location set to ${res.area.name}, Lahore`);
          return next;
        }
        if (res.outsideLahore) {
          setLocationNote(res.error);
          setUserLocation((prev) => {
            const updated: StoredLocation = prev
              ? { ...prev, outsideLahoreCity: res.outsideCity || "Outside Lahore" }
              : {
                  areaId: null,
                  areaName: null,
                  lat: null,
                  lng: null,
                  source: "manual",
                  outsideLahoreCity: res.outsideCity || "Outside Lahore",
                  strictAreaFilter: false,
                };
            void setStoredLocation(updated);
            return updated;
          });
        } else if (!opts.silent) {
          setLocationNote(res.error);
        }
        if (opts.notify) showToast(res.error, "info");
        return null;
      } finally {
        setLocating(false);
      }
    },
    [areas, showToast],
  );

  const selectManualArea = useCallback(async (area: ApiArea | null, strictFilter = false) => {
    const next: StoredLocation = area
      ? {
          areaId: area.id,
          areaName: area.name,
          lat: typeof area.lat === "number" ? area.lat : null,
          lng: typeof area.lng === "number" ? area.lng : null,
          source: "manual",
          outsideLahoreCity: null,
          strictAreaFilter: strictFilter,
        }
      : {
          areaId: null,
          areaName: null,
          lat: null,
          lng: null,
          source: "manual",
          outsideLahoreCity: null,
          strictAreaFilter: false,
        };
    setUserLocation(next);
    setLocationNote(area ? `Selected ${area.name}, Lahore` : "Showing all of Lahore");
    await setStoredLocation(next);
  }, []);

  const markWelcomeSeen = useCallback(async () => {
    setHasSeenWelcomeState(true);
    await setHasSeenWelcome(true);
  }, []);

  const appMode: "customer" | "provider" = useMemo(() => {
    if (!user?.is_worker) return "customer";
    return preferredMode ?? "provider";
  }, [user?.is_worker, preferredMode]);

  const setAppMode = useCallback(
    async (mode: "customer" | "provider") => {
      if (mode === "provider" && !user?.is_worker) return;
      setPreferredModeState(mode);
      await setStoredAppMode(mode);
    },
    [user?.is_worker],
  );

  const toggleAppMode = useCallback(async () => {
    if (!user?.is_worker) return;
    const next = appMode === "provider" ? "customer" : "provider";
    setPreferredModeState(next);
    await setStoredAppMode(next);
    showToast(next === "provider" ? "Switched to Provider Mode" : "Switched to Customer Mode", "info");
  }, [user?.is_worker, appMode, showToast]);

  const setStrictAreaFilter = useCallback(async (strict: boolean) => {
    setUserLocation((prev) => {
      if (!prev) return prev;
      const next = { ...prev, strictAreaFilter: strict };
      void setStoredLocation(next);
      return next;
    });
  }, []);

  const registerForPushIfPossible = useCallback(async () => {
    if (Platform.OS === "web" || !Device.isDevice) return;
    if (Constants.appOwnership === "expo") return;
    try {
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("madadgaar-alerts", {
          name: "Madadgaar Job & Quote Alerts",
          importance: Notifications.AndroidImportance.HIGH,
          vibrationPattern: [0, 200, 100, 200],
          lightColor: "#7C3AED",
        });
      }
      const { status: existing } = await Notifications.getPermissionsAsync();
      let finalStatus = existing;
      if (existing !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== "granted") return;

      const tokenRes = await Notifications.getExpoPushTokenAsync().catch(() => null);
      if (tokenRes?.data) {
        await setStoredPushToken(tokenRes.data);
        await api
          .registerPushToken(
            tokenRes.data,
            Platform.OS === "ios" ? "ios" : "android",
            Device.modelName || Device.deviceName || null,
          )
          .catch(() => undefined);
      }
    } catch {
      // Gracefully skip in Expo Go / simulators without FCM configured
    }
  }, []);

  // Hydrate persisted token, locale, theme, location & bootstrap
  useEffect(() => {
    let alive = true;
    (async () => {
      const [tok, loc, tm, savedLoc, seenWelcome, savedMode] = await Promise.all([
        getStoredToken(),
        getStoredLocale(),
        getStoredThemeMode(),
        getStoredLocation(),
        getHasSeenWelcome(),
        getStoredAppMode(),
      ]);
      if (!alive) return;
      setApiToken(tok);
      setLocaleState(loc);
      setThemeModeState(tm);
      if (savedLoc) setUserLocation(savedLoc);
      if (savedMode) setPreferredModeState(savedMode);
      setHasSeenWelcomeState(Boolean(seenWelcome || tok));
      await refreshBootstrap();
      if (alive) setReady(true);
      if (tok) void registerForPushIfPossible();
    })();
    return () => {
      alive = false;
    };
  }, [refreshBootstrap, registerForPushIfPossible]);

  // Auto-detect foreground Lahore location once areas are hydrated (if not manually overridden)
  useEffect(() => {
    if (!ready || areas.length === 0 || autoLocatedOnce.current) return;
    autoLocatedOnce.current = true;
    if (!userLocation || userLocation.source === "gps") {
      void detectMyLocation({ silent: false, notify: false });
    }
  }, [ready, areas.length, userLocation, detectMyLocation]);

  // Clear stale token automatically if server returns 401
  useEffect(() => {
    setOnUnauthorized(() => {
      setApiToken(null);
      void setStoredToken(null);
      setUser(null);
      showToast("Session expired — please sign in again.", "info");
    });
    return () => setOnUnauthorized(null);
  }, [showToast]);

  // Deep-link when user taps a push notification
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as { screen?: string; jobId?: string } | undefined;
      if (data?.screen === "job" && data?.jobId) {
        router.push(`/job/${data.jobId}`);
      } else {
        router.push("/(tabs)/alerts");
      }
    });
    return () => sub.remove();
  }, [router]);

  const signInWithToken = useCallback(
    async (token: string, nextUser: ApiUser) => {
      setApiToken(token);
      await setStoredToken(token);
      setUser(nextUser);
      await refreshBootstrap();
      void registerForPushIfPossible();
    },
    [refreshBootstrap, registerForPushIfPossible],
  );

  const signOut = useCallback(async () => {
    const pushTok = await getStoredPushToken();
    if (pushTok) {
      await api.unregisterPushToken(pushTok).catch(() => undefined);
      await setStoredPushToken(null);
    }
    await api.logout().catch(() => undefined);
    setApiToken(null);
    await setStoredToken(null);
    await setStoredAppMode(null);
    setPreferredModeState(null);
    setUser(null);
    setUnreadNotifications(0);
    showToast("Signed out.");
  }, [showToast]);

  const setLocale = useCallback(async (next: Locale) => {
    setLocaleState(next);
    await setStoredLocale(next);
    const wantRTL = next === "ur";
    if (Platform.OS !== "web" && I18nManager.isRTL !== wantRTL) {
      I18nManager.allowRTL(wantRTL);
      I18nManager.forceRTL(wantRTL);
      Alert.alert(
        next === "ur" ? "زبان تبدیل ہو گئی" : "Language Updated",
        next === "ur"
          ? "اردو لے آؤٹ (دائیں سے بائیں) کے لیے ایپ دوبارہ لوڈ ہو رہی ہے۔"
          : "Reloading to apply layout direction.",
        [
          {
            text: "OK",
            onPress: () => {
              void Updates.reloadAsync().catch(() => undefined);
            },
          },
        ],
      );
    }
  }, []);

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    setThemeModeState(mode);
    await setStoredThemeMode(mode);
  }, []);

  const isDark = themeMode === "dark" || (themeMode === "system" && systemScheme === "dark");
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      user,
      categories,
      areas,
      unreadNotifications,
      features,
      settings,
      demoAccounts,
      locale,
      isRTL: locale === "ur",
      themeMode,
      colors,
      isDark,
      userLocation,
      locating,
      locationNote,
      hasSeenWelcome,
      markWelcomeSeen,
      appMode,
      setAppMode,
      toggleAppMode,
      detectMyLocation,
      selectManualArea,
      setStrictAreaFilter,
      setLocale,
      setThemeMode,
      signInWithToken,
      signOut,
      refreshBootstrap,
      showToast,
    }),
    [
      ready,
      user,
      categories,
      areas,
      unreadNotifications,
      features,
      settings,
      demoAccounts,
      locale,
      themeMode,
      colors,
      isDark,
      userLocation,
      locating,
      locationNote,
      hasSeenWelcome,
      markWelcomeSeen,
      appMode,
      setAppMode,
      toggleAppMode,
      detectMyLocation,
      selectManualArea,
      setStrictAreaFilter,
      setLocale,
      setThemeMode,
      signInWithToken,
      signOut,
      refreshBootstrap,
      showToast,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {toast && (
        <View
          pointerEvents="none"
          style={[
            styles.toast,
            {
              backgroundColor:
                toast.tone === "error"
                  ? colors.bad
                  : toast.tone === "info"
                  ? colors.info
                  : colors.primaryDark,
            },
          ]}
        >
          <Text style={styles.toastText}>{toast.msg}</Text>
        </View>
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    bottom: 108,
    left: 18,
    right: 18,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: RADII.md,
    elevation: 6,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    zIndex: 999,
  },
  toastText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
});
