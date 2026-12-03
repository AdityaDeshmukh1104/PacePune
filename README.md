# PacePune

Installable React.js app configured both as a Progressive Web App (PWA) and as a native Android APK via Capacitor.

## Quick Start (Web / PWA)

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Building the Android `.apk`

### Option 1: Build in the Cloud via GitHub Actions (No Android Studio Required)
1. Push this project to a GitHub repository (`main` branch).
2. Open the **Actions** tab on GitHub and wait for **Build PacePune Android APK** to finish (or click **Run workflow**).
3. Download the **PacePune-debug-apk** artifact, unzip it, and install `app-debug.apk` on your Android phone (enable *Install unknown apps* if prompted).

### Option 2: Build Locally on Your Mac
Requires **Node.js (LTS)**, **Java JDK 17**, and **Android Studio (Android SDK)**.

```bash
npm install
npm run android:init
npm run android:apk
```

Your APK will be generated at:
`android/app/build/outputs/apk/debug/app-debug.apk`

Install it on a connected Android phone or running emulator with:
```bash
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

## Installing as a PWA on Android Chrome

Android Chrome requires **HTTPS** (or `localhost`) to enable the native **Install app** prompt.
- **Deploy to HTTPS**: Deploy to Vercel, Netlify, or Cloudflare Pages, open the URL in Android Chrome, and tap **Install**.
- **Test over USB**: Run `npm run dev`, open `chrome://inspect/#devices` on your Mac, forward port `5173` to `localhost:5173`, and open `http://localhost:5173` on your phone.
