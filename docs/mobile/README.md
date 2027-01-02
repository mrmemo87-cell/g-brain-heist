# Brains Heist iPhone and Android apps

The apps are the Brains Heist web app wrapped with [Capacitor 8](https://capacitorjs.com/). They ship the
built `dist/` folder inside the app and use the same Supabase backend as brainsheist.com, so every web
change reaches the apps on the next app build.

| | |
| --- | --- |
| App ID (both stores) | `com.brainsheist.app` |
| App name | Brains Heist |
| Bundled web folder | `dist-native/` (made by `scripts/prepare-native-web.mjs` from `dist/`) |
| Native projects | `android/` (Android Studio), `ios/` (Xcode, Swift Package Manager) |
| Link scheme | `brainsheist://` (opens the app; universal links come with the Apple account) |
| Icon and splash sources | `assets/` (regenerate with `npx @capacitor/assets generate`) |

## Everyday commands

```bash
npm run native:sync      # build, trim into dist-native/, copy into android/ and ios/
npm run native:android   # sync, then open Android Studio
npm run native:ios       # sync, then open Xcode (macOS only)
```

`npm run build` needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see `.env.example`). Set
`VITE_SITE_URL=https://www.brainsheist.com` for app builds so emails and sign-in links point at the website.

## Test builds without a Mac

- **Android:** the `Android test APK` GitHub Action builds a debug APK of each app on every pull request that
  touches the native shell, and on demand (Actions → Android test APK → Run workflow). Download it from
  the run's Artifacts and install it on an Android phone (allow "install unknown apps").
- **iPhone:** needs the Apple Developer account (Brains Heist LLC, waiting on the D-U-N-S number). A
  TestFlight workflow on a macOS runner will be added once the account exists.

## Three apps from one project

| | Brains Heist | Brains Heist Paper | Brains Heist IELTS |
| --- | --- | --- | --- |
| What it is | The full app | The free paper-quiz tool for teachers (`/paper`) | IELTS practice for learners (`/ielts`); sells IELTS Prime |
| App ID | `com.brainsheist.app` | `com.brainsheist.paper` | `com.brainsheist.ielts` |
| Launcher name | Brains Heist | BH Paper | BH IELTS |
| Android flavour | `brainsheist` | `paper` (`android/app/src/paper/`: name, icon, trimmed permissions) | `ielts` (`android/app/src/ielts/`: name, Blaze icon, no camera) |
| Web build | `npm run build` | `VITE_APP_FLAVOR=paper npm run build` | `VITE_APP_FLAVOR=ielts npm run build` |
| Bundled files | `node scripts/prepare-native-web.mjs` | `... --flavor paper` (app code and three static pages only) | `... --flavor ielts` (app code, IELTS lesson and mock files, Blaze's sounds, four static pages; about 7 MB) |
| Gradle tasks | `assembleBrainsheistDebug`, `bundleBrainsheistRelease` | `assemblePaperDebug`, `bundlePaperRelease` | `assembleIeltsDebug`, `bundleIeltsRelease` |
| Link scheme | `brainsheist://` | `brainsheistpaper://` | `brainsheistielts://` |
| Test build link | `releases/download/android-test/brains-heist-test.apk` | `releases/download/android-test/brains-heist-paper-test.apk` | `releases/download/android-test/brains-heist-ielts-test.apk` |

`cap sync` copies whichever web build is in `dist-native/` into `android/app/src/main/assets`, so build the
web content for an app right before its Gradle task (the two GitHub Actions do this per app). The
`Android release bundle` action asks which app to build.

In the Paper app (`src/lib/appFlavor.ts`, `IS_PAPER_APP`):

- every page load outside `/paper` goes to `/paper`; the back button leaves the app only from the Paper home;
- game preloading, streak reminders and Play billing are not started;
- printing goes through `PaperPrintPlugin.java`: the pages are laid out in a hidden frame by the same code as
  the website (`src/native/paperPrint.ts`) and handed to Android's print screen (printer or "Save as PDF");
- email links (confirm address, reset password) open brainsheist.com/paper in the browser; the teacher then
  signs in inside the app with the password;
- **Google sign-in needs one dashboard step:** Supabase → Authentication → URL Configuration → Redirect URLs →
  add `brainsheistpaper://**`. Until then, email and password sign-in works and Google sign-in does not return
  to the app.

The Paper launcher icon in `android/app/src/paper/res/mipmap-*` is a first version drawn in code
(`assets/paper/icon-512.png` is the Play Store size).

In the IELTS app (`src/lib/appFlavor.ts`, `IS_IELTS_APP`):

- every page load outside `/ielts` goes to the IELTS home; the only other pages are the two sign-in return pages
  and four static pages (privacy, terms, refund, delete account);
- the game and school shell is not a page of the app. A school admin, who would be sent to the school workspace,
  and any other way out of IELTS land on `/ielts/website`: a page that says that part is on brainsheist.com, with
  "Back to IELTS", "Open brainsheist.com" (the phone's browser) and "Sign out". It never redirects;
- a school learner with an IELTS seat uses the app like any learner; the "Brains Heist" back button is not shown;
- a signed-out visitor starts at `/ielts/start` (the warm-up and the free first lesson);
- the back button leaves the app from the IELTS home, the course and the start page;
- streak reminders, tap effects, the Blaze streak widget and Google Play billing work as in the main app;
- deleting the account is on the Account page (`/ielts/account`), as Google Play requires;
- **Google sign-in needs one dashboard step:** Supabase → Authentication → URL Configuration → Redirect URLs →
  add `brainsheistielts://**`. Until then, email and password sign-in works and Google sign-in does not return
  to the app;
- **IELTS Prime in the app needs Play Console first:** the subscription product `ielts_prime` (base plans
  `monthly`, `quarterly`, `yearly`) under `com.brainsheist.ielts`, a service account for the `play_billing`
  function, and its `GOOGLE_PLAY_PACKAGE_NAME` set to `com.brainsheist.ielts`. Until then the Prime page opens
  but a purchase cannot complete.

The IELTS launcher icon in `android/app/src/ielts/res/mipmap-*` is a close-up of the owner's Blaze artwork
(`design/blaze/blaze-source.png`, cut out) on the IELTS blue (`assets/ielts/icon-512.png` is the Play Store size).

## How the code tells it is inside the app

`src/lib/nativePlatform.ts` → `isNativeApp()`. Inside the app:

- the service worker, the "install this app" guide and the web-push prompt are switched off (`index.tsx`);
- `getSiteUrl()` returns `https://www.brainsheist.com` instead of the local `capacitor://localhost` origin;
- `src/native/nativeShell.ts` styles the status bar, handles the Android back button and opens
  `brainsheist://` / brainsheist.com links in the matching in-app page.

Use `publicSiteUrl('/api/...')` for anything that must reach the live website (Vercel `/api` routes,
files that are not bundled in the app).

## Paper app live updates (from 1.0.3)

The Paper app updates its own web code without a Google Play release (Google allows this for code that runs
in the WebView). Rules: `src/lib/paperLiveUpdate.ts`; start-up code: `src/native/paperLiveUpdate.ts`.

- Every push to `main` runs **Paper app live update** (`.github/workflows/paper-live-update.yml`): it builds the
  Paper code, zips `dist-native/` and uploads `paper-web-<build>.zip` and `paper-update.json` to the
  [`paper-live`](https://github.com/mrmemo87-cell/g-brain-heist/releases/tag/paper-live) pre-release.
- `<build>` is the commit time in seconds. APK/AAB builds bake the same number (`VITE_PAPER_WEB_BUILD`), so an
  app never downloads the code it was built with, and an older build never replaces a newer one.
- On launch the app reads the manifest; if it is newer it shows "Updating BH Paper…", downloads the zip
  (checksum checked), and restarts into it. Code that fails to start is rolled back by the plugin and skipped
  from then on. Plugin: `@capgo/capacitor-updater`, self-hosted, `autoUpdate: false`, `statsUrl: ''`.
- **Native changes** (a plugin, a permission, the icon, Android code) cannot go out this way. Release a new
  Play version and set `minNativeVersion` in `scripts/paper-live-update.json` to it in the same change: older
  apps then show "Please update BH Paper" (once a day, dismissible) and keep their current code.
- Paper builds start from `src/paperAppMain.tsx` (only the Paper screens), so the zip is about 1.5 MB.
- Testing an update: **Android test APK → Run workflow** with channel `paper-live-test`. It puts the test app at
  `releases/download/paper-live-test/brains-heist-paper-test.apk` and publishes the same code as a newer build
  to that channel. Install it and open it: it should show "Updating BH Paper…", restart, and the footer then
  shows `paper-live-test build <number>` one minute newer than before. Publishing is in
  `scripts/paper-live-publish.sh`, shared by both workflows.

## IELTS app live updates (from 1.0.0)

The IELTS app updates its web code the same way, on its own channel. Rules: `src/lib/ieltsLiveUpdate.ts` (names
and numbers; the shared rules are in `src/lib/paperLiveUpdate.ts`); start-up code: `src/native/ieltsLiveUpdate.ts`
(a copy of Paper's flow, kept separate so Paper's updater is never changed for another app's sake).

- Every push to `main` runs **IELTS app live update** (`.github/workflows/ielts-live-update.yml`): it builds the
  IELTS code, zips `dist-native/` and uploads `ielts-web-<build>.zip` and `ielts-update.json` to the `ielts-live`
  pre-release. The build number is `VITE_IELTS_WEB_BUILD` (the commit time), baked into APK and AAB builds too.
- **The IELTS build holds only IELTS.** `VITE_APP_FLAVOR=ielts` sets `__BH_IELTS_ONLY__` to the literal `true`
  (`vite.config.ts`), and `index.tsx` then drops the game, the school workspace, Paper and the demo pages before
  bundling. Bundled web code: 50.5 MB → 7.4 MB; each update zip is about 3 MB. Anything new that is not IELTS and
  is loaded from `index.tsx` needs the same `__BH_IELTS_ONLY__ ? NotInThisApp : …` guard, or the app grows again.
- On launch the app shows "Updating Brains Heist IELTS…" in the learner's language, downloads, and restarts. It
  does not start an update on a test, a mock or a task page; that update waits for the next launch.
- **Native changes** raise `minNativeVersion` in `scripts/ielts-live-update.json`; older apps then show "Please
  update Brains Heist IELTS" (once a day, dismissible).
- The Account page ends with "App updated: <date>" (and the channel and build number on a test channel).
- Testing an update: **Android test APK → Run workflow** with IELTS channel `ielts-live-test`. It puts the test
  app at `releases/download/ielts-live-test/brains-heist-ielts-test.apk` and publishes the same code as a newer
  build to that channel.
- `scripts/paper-live-publish.sh` publishes for both apps (`LIVE_APP=ielts` for this one); each app's files and
  clean-up are kept apart by name.

## Known gaps (next steps)

1. **App size — done.** PNGs were shrunk in place with `scripts/optimize-png-assets.py` (434 MB → 122 MB,
   same file names), battle sounds moved from WAV to MP3, and `scripts/prepare-native-web.mjs` builds
   `dist-native/` without admission-test sources, past-paper PDFs, reports and source maps. The app's web
   content is ~181 MB on disk and ~151 MB compressed, under Google Play's 200 MB base limit. Run the image
   script again whenever large PNGs are added.
2. **Google sign-in — done in code.** `services/oauthSignIn.ts` opens Google in the system browser inside
   the app and returns through `brainsheist://auth/callback`. **One dashboard step is required:** Supabase →
   Authentication → URL Configuration → Redirect URLs → add `brainsheist://**`. Sign in with Apple (App Store
   rule when Google sign-in is offered) follows once the Apple Developer account exists.
3. **Native push** (Firebase Cloud Messaging + APNs) to replace web push inside the app.
4. **Settings → Delete my account** (App Store rule).
5. **IELTS Prime** in-app purchase (Apple/Google) via RevenueCat; Paddle stays on the website.
