# HomePulse — Google Play Store Release Checklist

## App Identity
- **App Name:** HomePulse — Family Safety & Care
- **Package Name:** `com.homepulse.family`
- **Version:** `0.1.0+1` (`apps/mobile/pubspec.yaml`)
- **Privacy Policy URL:** `https://homepulse.vibears.in/privacy`
- **Terms of Service URL:** `https://homepulse.vibears.in/terms`
- **Delete Account / Data URL:** `https://homepulse.vibears.in/delete-account`
- **Support Email:** `support@sushilkumar.tech`

## Dedicated Upload Keystore (Generated Locally — DO NOT Commit)
- **Keystore Path:** `C:\Project\My Space\Keys\homepulse\homepulse-upload.jks`
- **Local Config:** `apps/mobile/android/key.properties` (gitignored)
- **Alias:** `upload`
- **SHA-1:** `F9:1D:47:FB:8D:7C:E9:16:FB:9C:03:28:16:ED:0E:AB:F9:CA:3C:10`
- **SHA-256:** `47:74:BC:90:44:20:74:1A:6A:5D:C8:E9:6A:A9:3B:75:B0:CF:62:05:4E:5C:ED:87:6E:61:13:56:90:FE:C5:D4`

> Back up `C:\Project\My Space\Keys\homepulse\homepulse-upload.jks` and `key.properties` to a password manager / encrypted backup. Losing the upload key requires a Play Console upload key reset.

## GitHub Actions Secrets Required for Signed `.aab`
Add these under **GitHub Repo → Settings → Secrets and variables → Actions**:
1. `ANDROID_KEYSTORE_BASE64` — base64 of `homepulse-upload.jks`
2. `ANDROID_KEYSTORE_PASSWORD` — `storePassword` from `apps/mobile/android/key.properties`
3. `ANDROID_KEY_ALIAS` — `upload`
4. `ANDROID_KEY_PASSWORD` — `keyPassword` from `apps/mobile/android/key.properties`
5. `GOOGLE_SERVICES_JSON_BASE64` — base64 of fresh `google-services.json` (after enabling Google Sign-In in Firebase and adding the SHA-1 / SHA-256 above)

PowerShell helper (copies base64 to clipboard without printing secrets):
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\Project\My Space\Keys\homepulse\homepulse-upload.jks")) | Set-Clipboard
```

## Trigger Signed Play Store Build & Download `.aab`
1. Push a new tag (or run **Actions → Build HomePulse Mobile Releases → Run workflow**):
   ```powershell
   git tag v0.1.0-beta.2; git push origin v0.1.0-beta.2
   ```
2. Open the completed run in GitHub Actions → **Artifacts**:
   - `HomePulse-Android-PlayStore-AAB` → extract `app-release.aab` (**upload this to Play Console**)
   - `HomePulse-Android-Release-APK` → extract `app-arm64-v8a-release.apk` (for direct WhatsApp/VPS testing)

## Personal Google Play Console Checklist
- [ ] One-time **$25** personal developer account registered & identity verified
- [ ] Create app (`HomePulse`) in Play Console (`com.homepulse.family`)
- [ ] Upload **App Icon** (`512×512` PNG), **Feature Graphic** (`1024×500`), and phone screenshots
- [ ] Complete **Privacy Policy**, **Data Safety**, **Content Rating**, **Target Audience**, and **Account Deletion** forms using the HTTPS URLs above
- [ ] Complete **Location Permission Declaration** (short demo video showing foreground/background family sharing consent)
- [ ] Upload `app-release.aab` to **Testing → Closed testing**
- [ ] Copy **Play App Signing** SHA-1 from Play Console → add to Firebase Console (`com.homepulse.family`) for live Google Sign-In
- [ ] **Mandatory Personal Account Rule:** Keep **≥12 opted-in testers** continuously active on Closed Testing for **14 consecutive days**, then click **Apply for Production**
- [ ] (Optional later) Configure Google Play Billing products (`plus_monthly`, `pro_monthly`, etc.) once live payments are enabled
