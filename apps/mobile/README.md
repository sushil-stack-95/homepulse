# HomePulse Mobile (Flutter Starter)

> **Note:** Flutter SDK is not installed on this workstation yet. Once installed, bootstrap the native Android/iOS folders inside this directory:

```powershell
cd apps/mobile
flutter create . --org com.homepulse --project-name homepulse_mobile --platforms android,ios
flutter pub get
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000
```

## Included Starter Modules
- `lib/core/config/app_config.dart` — API base URL & locked push payload discriminator keys
- `lib/core/network/api_client.dart` — Dio client with `flutter_secure_storage`, `Idempotency-Key`, and instant session wipe (`FORCE_LOGOUT_WIPE`)
- `lib/core/l10n/strings.dart` — English + Hindi copy including Play Store `ACCESS_BACKGROUND_LOCATION` Prominent Disclosure wording & `112/911/999` disclaimer
- `lib/features/senior_mode/senior_home_screen.dart` — High-contrast 3-button Senior Mode (`>=56dp`, 2s hold SOS, Assisted SMS fallback)
- `lib/features/readiness/readiness_screen.dart` — Safety Readiness Score (`0–5`) diagnostic view
