# Publishing **Bible game!** to the Apple App Store

Your Capacitor iOS project is built and verified inside `/home/antigravity/bible-game-app/`. Because Apple requires **macOS + Xcode** to sign and upload `.ipa` apps to the App Store, here is the exact step-by-step path from here to live on the App Store.

---

## Step 1: Apple Developer Account
Sign up for the **Apple Developer Program** (\$99/year) at [developer.apple.com/programs](https://developer.apple.com/programs/).

## Step 2: Update Two Placeholders
1. **Bundle ID** in `capacitor.config.json`: change `"appId": "com.biblegame.shuffle"` to your own unique reverse-domain ID (e.g. `com.yourname.biblegame`).
2. **Support Email** in `app-store/PRIVACY_POLICY.html`: replace `YOUR_SUPPORT_EMAIL@example.com` with your real support email.
3. Host `app-store/PRIVACY_POLICY.html` at a public HTTPS URL (free options: **GitHub Pages**, **Netlify Drop**, or **Cloudflare Pages**).

## Step 3: Build & Upload to App Store Connect

### Option A — Using a Mac (Fastest & Easiest)
1. Copy the `bible-game-app` folder to your Mac (or clone it from GitHub).
2. Run:
   ```bash
   npm install
   npm run ios:prepare
   npx cap open ios
   ```
3. In **Xcode**:
   - Select the **App** target → **Signing & Capabilities** → choose your **Team** (Apple Developer account) and verify the **Bundle Identifier**.
   - Open `App/Assets.xcassets/AppIcon.appiconset` and drag in `app-store/app-icon-1024.png` (1024×1024 RGB PNG, no transparency).
   - Set **Display Name** to `Bible game!`.
   - Select **Any iOS Device (arm64)** at the top, then click **Product → Archive**.
   - When the Archive organizer opens, click **Distribute App → App Store Connect → Upload**.

### Option B — Without a Mac (Cloud Build)
1. Push this project to a GitHub repository.
2. Connect the repo to **Codemagic** (free tier includes macOS build minutes!) or use the included `.github/workflows/ios-build.yml` GitHub Actions workflow to verify builds on `macos-latest`.
3. Add your App Store Connect API Key in Codemagic to sign and upload directly to **TestFlight** without owning a Mac.

## Step 4: Submit in App Store Connect
1. Go to [appstoreconnect.apple.com](https://appstoreconnect.apple.com/) → **Apps → + New App**.
2. Paste the ready-made copy from `app-store/APP_STORE_LISTING.md`.
3. Upload your **Privacy Policy URL**, **App Icon** (already bundled inside the build), and **3–5 iPhone screenshots** (capture directly from Xcode Simulator or a real iPhone via TestFlight).
4. Select your uploaded build under **Build**, verify **App Privacy** = *No data collected*, and click **Add for Review**.

Typical Apple review time: **24–48 hours**.

## Updating Questions or Scenes Later
Edit `src/questions.js` or add images in `public/images/`, then run:
```bash
npm run ios:prepare
```
and archive a new build number in Xcode.
