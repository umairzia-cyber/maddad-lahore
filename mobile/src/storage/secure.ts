import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

const TOKEN_KEY = "madadgaar_session_token_v1";
const PUSH_TOKEN_KEY = "madadgaar_push_token_v1";
const LOCALE_KEY = "madadgaar_locale_v1";
const THEME_KEY = "madadgaar_theme_v2";
const DRAFT_KEY = "madadgaar_post_draft_v1";
const LOCATION_KEY = "madadgaar_user_location_v1";
const WELCOME_SEEN_KEY = "madadgaar_welcome_seen_v1";
const APP_MODE_KEY = "madadgaar_app_mode_v1";
const BOOTSTRAP_CACHE_KEY = "madadgaar_bootstrap_ref_v1";

export interface StoredLocation {
  areaId: number | null;
  areaName: string | null;
  lat: number | null;
  lng: number | null;
  source: "gps" | "manual";
  placeLabel?: string | null;
  outsideLahoreCity?: string | null;
  strictAreaFilter?: boolean;
}

export async function getStoredToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(TOKEN_KEY);
  }
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return AsyncStorage.getItem(TOKEN_KEY);
  }
}

export async function setStoredToken(token: string | null): Promise<void> {
  if (Platform.OS === "web") {
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
    else await AsyncStorage.removeItem(TOKEN_KEY);
    return;
  }
  try {
    if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
    else await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

export async function getStoredPushToken(): Promise<string | null> {
  return AsyncStorage.getItem(PUSH_TOKEN_KEY);
}

export async function setStoredPushToken(token: string | null): Promise<void> {
  if (token) await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
  else await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
}

export async function getStoredLocale(): Promise<"en" | "ur"> {
  const v = await AsyncStorage.getItem(LOCALE_KEY);
  return v === "ur" ? "ur" : "en";
}

export async function setStoredLocale(locale: "en" | "ur"): Promise<void> {
  await AsyncStorage.setItem(LOCALE_KEY, locale);
}

export async function getStoredThemeMode(): Promise<"light" | "dark" | "system"> {
  const v = await AsyncStorage.getItem(THEME_KEY);
  if (v === "light" || v === "dark" || v === "system") return v;
  return "dark"; // Obsidian Dark default with 1-tap Daylight toggle
}

export async function setStoredThemeMode(mode: "light" | "dark" | "system"): Promise<void> {
  await AsyncStorage.setItem(THEME_KEY, mode);
}

export async function getPostDraft<T>(): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function savePostDraft(draft: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export async function clearPostDraft(): Promise<void> {
  await AsyncStorage.removeItem(DRAFT_KEY).catch(() => undefined);
}

export async function getStoredLocation(): Promise<StoredLocation | null> {
  try {
    const raw = await AsyncStorage.getItem(LOCATION_KEY);
    return raw ? (JSON.parse(raw) as StoredLocation) : null;
  } catch {
    return null;
  }
}

export async function setStoredLocation(loc: StoredLocation | null): Promise<void> {
  try {
    if (loc) await AsyncStorage.setItem(LOCATION_KEY, JSON.stringify(loc));
    else await AsyncStorage.removeItem(LOCATION_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function getHasSeenWelcome(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(WELCOME_SEEN_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function setHasSeenWelcome(seen: boolean): Promise<void> {
  try {
    if (seen) await AsyncStorage.setItem(WELCOME_SEEN_KEY, "1");
    else await AsyncStorage.removeItem(WELCOME_SEEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function getStoredAppMode(): Promise<"customer" | "provider" | null> {
  try {
    const v = await AsyncStorage.getItem(APP_MODE_KEY);
    return v === "provider" || v === "customer" ? v : null;
  } catch {
    return null;
  }
}

export async function setStoredAppMode(mode: "customer" | "provider" | null): Promise<void> {
  try {
    if (mode) await AsyncStorage.setItem(APP_MODE_KEY, mode);
    else await AsyncStorage.removeItem(APP_MODE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function getCachedBootstrapRef<T>(): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(BOOTSTRAP_CACHE_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function setCachedBootstrapRef(data: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(BOOTSTRAP_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}
