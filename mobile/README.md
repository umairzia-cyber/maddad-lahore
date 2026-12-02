# Madadgaar Lahore — Mobile App (Expo / React Native)

Dedicated native mobile application for **Madadgaar Lahore** (Android & iOS) with full functional parity with the web platform, powered by the same backend (`/api/v1/*`), accounts, sessions, and PostgreSQL/PostGIS database.

## Quick Start (Local Development)

1. Start the backend server from the repository root (`SU_LIST`):
   ```bash
   npm run dev
   ```
2. Install mobile dependencies (if not already installed):
   ```bash
   cd mobile
   npm install
   ```
3. Point the mobile app to your backend URL (optional — defaults to your LAN IP or `10.0.2.2:3000` on Android Emulator / `localhost:3000` on iOS Simulator):
   ```bash
   set EXPO_PUBLIC_API_BASE_URL=http://<YOUR_PC_LAN_IP>:3000
   npx expo start
   ```
4. Scan the QR code with **Expo Go** (Android/iOS) on the same Wi-Fi network, or press `a` (Android Emulator) / `i` (iOS Simulator).

## Building Android (.aab/.apk) & iOS (.ipa) from Windows

Install EAS CLI (`npm i -g eas-cli`), run `eas login`, then:
- **Android Development Build (includes FCM native push):** `eas build --profile development --platform android`
- **Production Android AAB (Play Store):** `eas build --profile production --platform android`
- **Production iOS IPA (App Store — builds in the cloud without a Mac):** `eas build --profile production --platform ios`

## Native Push Notifications (FCM / APNs)

- Backend table: `device_push_tokens` (`migrations/0007_mobile_push_tokens.sql`)
- Endpoints: `POST /api/v1/devices/push-token` & `DELETE /api/v1/devices/push-token`
- For Android release builds, place your Firebase `google-services.json` in `mobile/` and add `googleServicesFile: "./google-services.json"` under `android` in `app.config.ts`.
