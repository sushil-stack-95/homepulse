# HomePulse Mobile (Flutter App — All MVP Screens Implemented)

> **Note:** Flutter SDK is not installed on this workstation yet. Once installed, generate native Android/iOS folders and run:

```powershell
cd apps/mobile
flutter create . --org com.homepulse --project-name homepulse_mobile --platforms android,ios
flutter pub get
flutter analyze
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:4000
```

## Implemented Screens & Flows (`lib/`)
1. `features/auth/login_screen.dart` — Ad-free brand header, Google & Apple Sign-In (Guideline 4.8), 18+ age gate, EN/HI toggle, `112/911/999` disclaimer
2. `features/onboarding/permission_onboarding_screen.dart` — Progressive permissions + exact Play Store `ACCESS_BACKGROUND_LOCATION` Prominent Disclosure + OEM battery wizard
3. `features/home/home_dashboard_screen.dart` — Multi-circle switcher, Readiness Score pill, Active/Paused status card, Map pin placeholder, member cards & On-Demand Ping
4. `features/status/pause_status_sheet.dart` — Pause toggle, auto-resume timers (`1h`/`3h`/`Tomorrow`), quick reason chips, 60-char note
5. `features/families/family_screen.dart` — 1-tap WhatsApp parent invite, join via 8-char code, 24h Guest Pass, Leave Circle
6. `features/alarms/alarms_screen.dart` — Own vs Shared Family Alarms presets, Done/10m Snooze, Medicine Reminders with GDPR Art. 9 consent
7. `features/sos/sos_screen.dart` — 3s cancelable SOS countdown, resolve *"I'm Safe"*, `112` dialer, Assisted SMS fallback, Walk With Me launcher, Offline Emergency Medical Card
8. `features/profile/profile_transparency_screen.dart` — Immutable *"Who Viewed My Location"* log, Senior Mode toggle, loud-alarm anti-spam toggle, GDPR Export & Delete Account
9. `features/senior_mode/senior_home_screen.dart` — High-contrast 3-button Senior Mode (`>=56dp`, 2s hold SOS)
10. `features/readiness/readiness_screen.dart` — Safety Readiness Score (`0–5`) checklist
