# HomePulse — Firebase (FCM) & Google Maps SDK Setup Guide

Both **NestJS Backend** (`firebase-admin`) and **Flutter Mobile** (`firebase_core`, `firebase_messaging`, `google_maps_flutter`) are **already wired in code**. Right now they run safely in fallback/dry-run mode until you paste your real project keys below.

---

## 1. Backend — Activate LIVE FCM Push Notifications

1. Go to **Firebase Console → Project Settings → Service Accounts → Generate new private key**.
2. Save the JSON file **outside Git** (e.g., `C:\secrets\homepulse-firebase-adminsdk.json` — `*firebase-adminsdk*.json` is already in `.gitignore`).
3. Update `.env`:
   ```env
   FCM_PROJECT_ID=your-firebase-project-id
   FCM_SERVICE_ACCOUNT_JSON_PATH=C:/secrets/homepulse-firebase-adminsdk.json
   ```
4. Restart `apps/backend` and check `GET http://localhost:4000/v1/health`:
   - `"fcm": "fcm_live"` confirms live FCM is active!

---

## 2. Flutter Mobile — Activate Firebase (Android & iOS)

1. In Firebase Console, register Android app with package name **`com.homepulse.homepulse_mobile`** (or change `applicationId` in `apps/mobile/android/app/build.gradle.kts` to `com.homepulse.family`).
2. Download and place:
   - Android: `apps/mobile/android/app/google-services.json` *(already gitignored)*
   - iOS: `apps/mobile/ios/Runner/GoogleService-Info.plist` *(already gitignored)*
3. *(Optional for Web/all platforms)* Run:
   ```powershell
   dart pub global activate flutterfire_cli
   cd apps/mobile
   flutterfire configure
   ```
4. Get your Android debug **SHA-1 / SHA-256** (needed for Google Sign-In & Maps key restriction):
   ```powershell
   cd apps/mobile/android
   .\gradlew signingReport
   ```

---

## 3. Google Maps SDK — Activate Live Pins & Safe Zones

1. In **Google Cloud Console**, enable **Maps SDK for Android** (and **Maps SDK for iOS** for Phase 2).
2. Create an API key restricted to your Android package name + SHA-1 fingerprint, and set a **billing budget alert**.
3. Pass the key safely in `apps/mobile/android/local.properties` *(gitignored)* or env:
   ```properties
   GOOGLE_MAPS_API_KEY=AIzaSyYourRestrictedKeyHere
   ```
4. Run on an Android device/emulator with:
   ```powershell
   cd apps/mobile
   flutter run --dart-define=ENABLE_GOOGLE_MAPS=true --dart-define=API_BASE_URL=http://10.0.2.2:4000
   ```
   *(For physical phone on Wi-Fi, replace `10.0.2.2` with your PC LAN IP.)*

---

## 4. Play Store Note
- `AndroidManifest.xml` already declares `ACCESS_BACKGROUND_LOCATION`, `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, and `FOREGROUND_SERVICE_LOCATION` (and intentionally omits `SEND_SMS` and `USE_EXACT_ALARM` to comply with Google Play policy!).
