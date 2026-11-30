# Building Windows `.exe` & Android `.apk` (Free Cloud Releases)

Everything is already wired up in your repo:
- **Offline fonts** (`@fontsource/*`), **real-time Firestore `onSnapshot` sync** across devices, **safe-area & Android Back button handling**, and **in-app update prompts**.
- **Tauri v2** (`habitsheet/frontend/src-tauri/`) for the Windows `.exe` + automatic self-updates.
- **Capacitor** (`habitsheet/frontend/capacitor.config.ts`) for the Android `.apk`.
- **Improved Sprout Icon** (`habitsheet/frontend/resources/icon.svg` & `icon-foreground.svg`).
- **GitHub Actions** (`.github/workflows/release.yml`) to build both `.exe` and `.apk` in the cloud automatically when you push a version tag.

Follow these 4 one-time steps in Windows PowerShell to publish your first `.exe` and `.apk`.

---

## Step 1: Install Packages & Verify Tests/Build Locally

```powershell
cd "c:\Users\KATHIRVEL\Desktop\Habit-Tracker-main\habitsheet\frontend"
npm install
npm run icons:generate
npm test
npm run build
```

---

## Step 2: Generate Your Two Signing Keys (One-Time Only)

### A. Windows Auto-Updater Key (Tauri)
```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.tauri" | Out-Null
npx tauri signer generate -w "$env:USERPROFILE\.tauri\habitsheet.key"
```
1. Enter a password and remember it.
2. Open `C:\Users\KATHIRVEL\.tauri\habitsheet.key.pub` and copy its single-line text:
   ```powershell
   Get-Content "$env:USERPROFILE\.tauri\habitsheet.key.pub"
   ```
3. Paste that string into `habitsheet/frontend/src-tauri/tauri.conf.json`, replacing `"REPLACE_WITH_YOUR_TAURI_PUBLIC_KEY"`.

### B. Android APK Keystore
If Java `keytool` is not installed yet:
```powershell
winget install EclipseAdoptium.Temurin.17.JDK
```
*(Close and reopen PowerShell after installing Java, then run:)*
```powershell
keytool -genkey -v `
  -keystore "$env:USERPROFILE\habitsheet-release.keystore" `
  -alias habitsheet `
  -keyalg RSA `
  -keysize 2048 `
  -validity 10000
```
- Enter a keystore password (use the same password for key password when asked).
- **Back up `C:\Users\KATHIRVEL\habitsheet-release.keystore`** in a safe personal folder (never commit it to GitHub).

---

## Step 3: Add Secrets to GitHub & Domains to Firebase

### A. GitHub Secrets
Open `https://github.com/KATHIRVEL43/Habit-Tracker` → **Settings → Secrets and variables → Actions → New repository secret**, and add these **12 secrets**:

1. `VITE_FIREBASE_API_KEY` *(from your `habitsheet/frontend/.env`)*
2. `VITE_FIREBASE_AUTH_DOMAIN`
3. `VITE_FIREBASE_PROJECT_ID`
4. `VITE_FIREBASE_STORAGE_BUCKET`
5. `VITE_FIREBASE_MESSAGING_SENDER_ID`
6. `VITE_FIREBASE_APP_ID`
7. `TAURI_SIGNING_PRIVATE_KEY` — copy to clipboard with:
   ```powershell
   Get-Content "$env:USERPROFILE\.tauri\habitsheet.key" -Raw | Set-Clipboard
   ```
8. `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` — password from Step 2A.
9. `ANDROID_KEYSTORE_BASE64` — copy to clipboard with:
   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\habitsheet-release.keystore")) | Set-Clipboard
   ```
10. `ANDROID_KEYSTORE_PASSWORD` — password from Step 2B.
11. `ANDROID_KEY_ALIAS` — `habitsheet`
12. `ANDROID_KEY_PASSWORD` — password from Step 2B.

### B. Firebase Authorized Domains
Open **Firebase Console → Build → Authentication → Settings → Authorized domains** and make sure these 3 domains are listed:
- `localhost` *(Android `.apk` + local dev)*
- `tauri.localhost` *(installed Windows `.exe`)*
- `habit-tracker-woad-nine.vercel.app` *(live website)*

---

## Step 4: Publish Release `v1.0.0` (Builds `.exe` + `.apk` in the Cloud!)

```powershell
cd "c:\Users\KATHIRVEL\Desktop\Habit-Tracker-main"
git add .
git commit -m "Add Windows Tauri EXE, Android Capacitor APK, offline fonts, and live sync"
git tag v1.0.0
git push origin main --tags
```

1. Open **GitHub → Actions** tab and wait ~5–8 minutes for both `build-windows` and `build-android` to finish.
2. Open **GitHub → Releases** (`v1.0.0`) and download:
   - **`Habit Tracker_1.0.0_x64-setup.exe`** → install on your Windows laptop.
   - **`Habit-Tracker-v1.0.0.apk`** → send to your Android phone and install.

---

## Future Updates (Takes 10 Seconds)
Whenever you make any change and want to update Web + Windows + Android:
```powershell
cd "c:\Users\KATHIRVEL\Desktop\Habit-Tracker-main\habitsheet\frontend"
npm run version:sync 1.0.1

cd "c:\Users\KATHIRVEL\Desktop\Habit-Tracker-main"
git add .
git commit -m "Release v1.0.1"
git tag v1.0.1
git push origin main --tags
```
- **Vercel** updates the website automatically.
- **Windows `.exe`** automatically prompts **Update** on next launch and restarts into `v1.0.1`.
- **Android `.apk`** shows **Update v1.0.1 available → Download** and installs right over `v1.0.0` while keeping your login and offline cache.
