# Building Standalone `.exe` Installer & Android `.apk`

## 1. Windows Setup Installer (`Setup.exe` & Portable `.exe`)
The `desktop/` folder is preconfigured with **Electron** + **electron-builder**:
```powershell
cd desktop
npm install
npm run dist:win
```
Output appears in `desktop/dist-installer/`:
- `OBS Graphics Studio Setup 3.2.0.exe` (standard Windows installer with Start Menu & Desktop shortcut)
- `OBS Graphics Studio 3.2.0.exe` (single-file portable app)

## 2. Android Remote App — Instant Install (PWA, No APK Needed)
1. Start `OBS-Graphics-Studio.exe` on your Windows PC.
2. Connect your Android phone/tablet to the same Wi-Fi network or Windows Mobile Hotspot.
3. Open `http://<PC-IP>:3000` in Chrome → tap menu (**⋮**) → **Install app** / **Add to Home screen**.
4. Launches full-screen with its own icon like a native app.

## 3. Android Signed `.apk` (via Android Studio + Capacitor)
Install **Android Studio**, then run from the project root:
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
In Android Studio: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
*Note: The Android app connects as a remote controller to the Windows PC running OBS Graphics Studio on the same local Wi-Fi or hotspot.*
