import type { ExpoConfig, ConfigContext } from "expo/config";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: "Madadgaar",
  slug: "madadgaar-lahore",
  owner: "madad-corp",
  scheme: "madadgaar",
  version: "1.0.0",
  runtimeVersion: {
    policy: "sdkVersion",
  },
  updates: {
    url: "https://u.expo.dev/4111172f-d467-408e-af4e-d2246655a65e",
  },
  platforms: ["ios", "android"],
  orientation: "portrait",
  icon: "./assets/icon.png",
  backgroundColor: "#0B0D14",
  userInterfaceStyle: "dark",
  ios: {
    supportsTablet: true,
    bundleIdentifier: "pk.madadgaar.lahore",
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        "Madadgaar uses your approximate Lahore location to match your request with nearby providers within 6 km.",
      NSCameraUsageDescription:
        "Madadgaar uses your camera to take work photos, profile photos, or CNIC verification selfies.",
      NSPhotoLibraryUsageDescription:
        "Madadgaar uses your photo library so you can attach reference photos or work samples.",
    },
  },
  android: {
    package: "pk.madadgaar.lahore",
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundImage: "./assets/adaptive-icon-bg.png",
      backgroundColor: "#4C1D95",
    },
    permissions: [
      "ACCESS_COARSE_LOCATION",
      "ACCESS_FINE_LOCATION",
      "CAMERA",
      "POST_NOTIFICATIONS",
    ],
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [
          { scheme: "https", host: "madadgaar.pk", pathPrefix: "/jobs" },
          { scheme: "https", host: "madadgaar.pk", pathPrefix: "/providers" },
        ],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
  },
  plugins: [
    "expo-router",
    "expo-asset",
    "expo-font",
    "expo-secure-store",
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "Allow Madadgaar to match your Lahore neighbourhood and show approximate distances.",
      },
    ],
    [
      "expo-image-picker",
      {
        photosPermission: "Allow Madadgaar to attach photos of your request or portfolio.",
        cameraPermission: "Allow Madadgaar to capture photos or verification selfies.",
      },
    ],
    [
      "expo-notifications",
      {
        color: "#6D28D9",
        defaultChannel: "madadgaar-alerts",
      },
    ],
  ],
  experiments: {
    typedRoutes: false,
  },
  extra: {
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL || "https://maddadgaar-three.vercel.app",
    supportsRTL: true,
    eas: {
      projectId: "4111172f-d467-408e-af4e-d2246655a65e",
    },
  },
});
