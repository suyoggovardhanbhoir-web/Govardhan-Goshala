# Govardhan Goshala — Android (React Native + Expo) Build Guide

This web application is **not** a published Play Store APK by itself. A dedicated React Native + Expo starter companion project is included in `/android-expo/` sharing the same Firebase backend.

## 1. Prerequisites
- Node.js 20+
- Expo CLI (`npm install -g eas-cli`)
- An Expo account (`eas login`)
- Android Studio (optional, for local emulator testing)

## 2. Connect Firebase
1. Copy your Firebase web config values from `firebase-applet-config.json` into `android-expo/firebaseConfig.ts`.
2. In **Firebase Console → Authentication → Sign-in method**, enable **Phone** (for Mobile OTP Login) alongside Google.
3. Add your Android package name `in.govardhangoshala.dairy` and SHA-1/SHA-256 fingerprints in Firebase Project Settings.

## 3. Connect Razorpay & Secrets (Web Backend)
Add these secrets in **Settings → Secrets** on your deployment host:
- `RAZORPAY_KEY_ID`
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`

Online payments stay `PENDING` until live keys are configured and signature verification succeeds.

## 4. Build Installable APK or Play Store AAB
```bash
cd android-expo
npm install
npx eas build -p android --profile preview      # Generates installable APK
npx eas build -p android --profile production   # Generates signed Play Store AAB
```

## 5. Third-Party Delivery Tracking
Currently operates in **Own Delivery** mode. Real third-party tracking requires connecting your courier partner API credentials on the server (`server.ts`).
