# Bible game! (iOS App Store Project)

A calm, offline-ready solo Bible shuffle card & True/False trivia app wrapped with **Capacitor** for the **Apple App Store**.

## Features
- **202 Bible cards** (`90` True/False, `93` Multiple Choice, `19` Who Am I?) across 6 topics
- **5 embedded HD cloud & nature backdrops** that auto-rotate with smooth crossfades
- **Tactile stacked shuffle deck** with swipe gestures, flip/hint controls, and optional 15s timer
- **Saved / Bookmarked cards** tab + **My Custom Cards** creator (with JSON import/export)
- **Native iOS polish**: `@capacitor/haptics`, `@capacitor/status-bar`, `@capacitor/splash-screen`, safe-area insets for Dynamic Island / Home Indicator, and automatic Light & Dark mode
- **100% offline, zero ads, zero tracking**

## Project Layout
- `src/` — App code, Tailwind v4 styles, and 142-card bank (`src/questions.js`)
- `public/images/` — 5 bundled WebP nature & cloud backdrops
- `ios/` — Native Xcode project (`ios/App/App.xcodeproj`) with App Icon & Splash Screen wired in
- `app-store/` — App Store submission kit:
  - `app-icon-1024.png` (1024×1024 RGB, no alpha)
  - `splash-2732.png` (2732×2732 launch image)
  - `PRIVACY_POLICY.html` (ready to host publicly)
  - `APP_STORE_LISTING.md` (copy-paste App Store Connect metadata)
  - `SUBMIT_TO_APP_STORE.md` (step-by-step publishing guide)
- `.github/workflows/ios-build.yml` — Automated macOS build smoke check

## Commands
```bash
npm install
npm run dev          # Preview locally in browser
npm run ios:prepare  # Build offline dist/ and sync into ios/
npx cap open ios     # Open in Xcode (macOS)
```
