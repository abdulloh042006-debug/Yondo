# Yondo mobile app (Expo / React Native)

One app for every role: a customer books, a companion accepts the booking in the same app. The owner has not decided yet between one app with role modes and two separate apps. One app is the working default because `apps/web` works the same way, and the choice can be changed later.

## What it has

| Area | Screens | Rules it keeps |
| --- | --- | --- |
| Discovery | list and cards with search, service, rating, city, language, price and sorting | the verified badge only when the API says `verified: true`; photos come from short-lived signed URLs |
| Sign-in | username or phone + password first; a one-time code via Telegram second (sign-up); "Parolni unutdingizmi?" = phone → code → new password; setup of username + password after a code sign-in; Terms/Privacy consent with versions | errors chosen by `code` (`invalid_credentials`, `password_login_blocked`, `rate_limited`); the on-screen code exists only in development; `docs/login-password.md` |
| Password autofill | the phone's own password manager (iOS Keychain / Google Password Manager) offers the saved login on the sign-in, setup, reset and change forms and unlocks it with Face ID or a fingerprint | hints only (`src/autofill.ts`: `textContentType`, `autoComplete`, `importantForAutofill`, iOS `passwordRules` 8–128); no in-app biometric lock (owner, 2026-11-16); the native prompt can only be confirmed on a device |
| Booking | form with exactly the 5 API fields (service, start instant, duration, place, `Asia/Tashkent`) | Tashkent wall time is sent as an explicit `+05:00` instant |
| Bookings | paged list and detail, with accept and decline for companions | |
| Payment | "Go to payment" only for `accepted`, opens the provider's `checkout_url` | the Web and Expo clients derive the same key for each attempt. A 503 reuses the key. An explicitly failed attempt allows a new key. The DEMO simulator stays in the app and never moves money |
| Safety | report and block **via `booking_id`** (the app never sees the other side's user id); SOS dialog | SOS offers 112 and trusted contacts through the phone's own dialer and SMS app, plus a moderator signal for an active meeting; it never claims help was sent |
| Favourites | heart on cards and profiles, the Sevimlilar tab | customers only; the same `GET/PUT/DELETE /discovery/favorites` endpoints as the web; every change waits for the server |
| Profil | only the person (owner, 2026-11-14): picture, name and "about" (a companion's public profile; a customer sees a masked number), personal data with **Tahrirlash**, and a Sozlamalar gear | same `PUT /auth/profile` as the web `/account` |
| Settings | language uz / ru / en, Uzbek alphabet 1995 / 2026, theme, Bildirishnomalar (with the unread badge), Hisob ("Men kimman" roles, companion studio, sign out), account deletion, Yordam, Terms/Privacy; opened from Profil (and from Kirish when signed out), never a tab | the same groups and order as the web `/settings`; the language follows the account (`users.ui_locale`) |
| Notifications | paged inbox, booking links, individual reads for notices without a booking, mark all read | `GET /notifications`, `/unread-count`, `POST …/read`, `…/read-all` |
| Help & safety | 112, SOS, reports go through a booking, my reports, trusted contacts (add/remove), FAQ, support requests | the web `/help` texts from the shared dictionaries |
| Account deletion | request, pending state and cancellation | Hold for 1.5 seconds or use two-step confirmation, as for booking cancellation and blocking.  `GET/POST/DELETE /account/deletion` |

**Navigation = the web dock** (`apps/web/src/ui/Layout.tsx`): signed in **Kashf · Sevimlilar · Bronlar · Profil**, signed out **Kashf · Kirish**, the same icons, order and `nav.*` labels. The top bar holds the Yondo symbol and name. Help and eligible booking details open SOS. Language and theme choices open from Settings, with a language shortcut at sign-in. Safe areas come from `react-native-safe-area-context` (Android 15 draws edge to edge).

**Look = the web's Yondo themes**: Space Grotesk headings and Manrope text (SIL OFL, bundled from `@expo-google-fonts`, as the web loads them), glass cards (translucent fill + hairline border), pill buttons and chips, a soft carrot glow behind the page, gentle press/enter motion that turns off with the OS "reduce motion" setting.

**Launcher icon**: `assets/adaptive-icon.png` (foreground) and `assets/adaptive-monochrome.png` keep the official symbol inside the Android safe zone (≈ 58 % of the canvas, centred) on paper; `assets/icon.png` is the legacy/iOS icon. Before/after: `docs/parity/launcher-icon-before-after.png`. Web ↔ mobile screenshots: `docs/parity/side-by-side-*.jpg` (`e2e/parity.mjs`); owner walkthrough video: `e2e/walkthrough.mjs`.

**Brand.** Only paper `#F5F2EC`, ink `#111111` and carrot `#E8501A`, in the themes `yondo` (day) and `yondo-tun` (night), or following the phone's setting. Carrot never carries small text: it is used for borders, dots and fills with ink text. The icons are copied from `design-prototype/brand/logo/png`.

**One source of text.** The app imports these from `apps/web/src`, so they are written in one place only:
- the uz / ru / en dictionaries (`uz.ts` in the 2026 alphabet, 1995 derived);
- money and date formatting (integer tiyin, Tashkent time);
- error messages chosen by the API error `code`;
- the labels;
- the legal document versions.

`metro.config.js` makes those shared files use this app's React. New mobile texts are the `mobile.*` keys in the web dictionaries.

**Not in the mobile app yet** (they work in the web app; Sozlamalar links there when `EXPO_PUBLIC_WEB_URL` is set: the companion studio, Terms and Privacy):
- chat;
- meeting check-in;
- reviews;
- iOS push delivery (Android registration requires a Firebase-enabled build and a configured server),
- the companion studio (profile, services, photos, availability);
- beta feedback (the web `/help` form);
- gifts;
- location in SOS.

## Run

```bash
cd apps/mobile
npm ci
cp .env.example .env    # EXPO_PUBLIC_API_URL: on a phone use the computer's LAN address or the HTTPS API, not localhost
npx expo start          # scan the QR code with Expo Go
```

## Checks

In a clean disposable copy, run `npx expo prebuild --platform android --no-install`
and `python e2e/android_manifest.py` from this folder to inspect the generated
project. The image picker relies on the system's per-photo grant. The app
plays a short alert in the foreground and keeps the Android notification
channel sound. It does not need recording, a playback service, overlays or
broad photo storage permissions. The check also verifies system theme support
and SecureStore backup exclusions. A compiled APK needs a separate check.

### Isolated Android review

Use a clean, disposable checkout with Node 22, Java 17, Python 3.12, Android
SDK 37 and build tools 37.0.0. The review package is `uz.yondo.app.review`.
Keep both URLs on loopback and omit Firebase configuration. The network
exception is written only into the generated review project.

```bash
# From apps/mobile after npm ci. Use one clean checkout per ABI.
export YONDO_ANDROID_REVIEW=1 EXPO_NO_DOTENV=1 EXPO_NO_TELEMETRY=1 CI=1
export EXPO_PUBLIC_API_URL=http://127.0.0.1:8765 EXPO_PUBLIC_WEB_URL=http://127.0.0.1:8765
npx expo prebuild --platform android --no-install
python e2e/android_review.py prepare
abi=x86_64  # arm64-v8a for the separate ARM build
(cd android && ./gradlew assembleRelease --no-daemon --max-workers=2 -PreactNativeArchitectures="$abi")
apk=android/app/build/outputs/apk/release/app-release.apk
python e2e/android_review.py check "$apk" "$abi"
```

For the x86_64 smoke, use a fresh Linux runner with KVM and an empty AVD
slot at port 5554. Install the API with its dev dependencies and build
`apps/web` at the same Git revision. Run `python e2e/android_smoke.py --fixture-only`
to verify the temporary API and seeded login separately. With `ANDROID_HOME`
and `RUNNER_TEMP` set, run `bash e2e/android_emulator.sh "$apk"`. The smoke
uses only the named emulator and reverses port 8765 for the duration of
the check. It keeps UI dumps and the generated login out of the logs.
Treat any review artifact as a debug-key signed test build. Physical devices
and FCM delivery require separate acceptance.

In GitHub Actions, choose **Mobile APK** on the review branch and check
**isolated_review**. Leaving that option off selects the public preview.
For a fresh pair of test APKs, leave **replay_x86** empty. To change only
the emulator harness, supply the previous isolated build's numeric run ID,
full 40-character source SHA and the 64-character SHA-256 of the extracted
x86_64 APK joined with colons. Copy the APK digest from the trusted build
log. The ZIP digest belongs to the archive and will fail this check.

Replay verifies the source ancestry, compares the app, Web, API and demo
sources, and checks the downloaded APK's hash, signature, permissions,
network policy, architecture and embedded origin. It skips the Gradle
builds and artifact uploads. Use a new isolated build when the binary
or backend changes or the artifact has expired.

The emulator checks hardware Enter and the on-screen Sign in button with
separate fresh review installs and disposable databases. Each case must
reach the English signed-in dock, open a seeded booking list, select the
night theme and recover the session and selection after a cold start.
It then switches to Russian, checks the signed-in dock again and opens
discovery. Both languages must show a DEMO result from the local API.
Only predefined diagnostic labels are logged. No login details, UI tree,
screenshots or logcat are collected as artifacts.

### Expo Web

```bash
npm run typecheck                                   # also checks the shared apps/web modules
npx expo export --platform web --output-dir /tmp/m  # Metro bundle (CI job "Mobile app typecheck and bundle")
# With the API development virtual environment active, start the local server
# in one terminal from apps/mobile. Use a new temporary DB for each script.
YONDO_WEB_DIST=/tmp/m YONDO_AUTH_REQUIRE_PASSWORD_SETUP=true PYTHONPATH=../api/src python ../web/e2e/server.py 8765 --temporary

# In a second terminal from apps/mobile, set CHROME to a local Chromium
# executable when using the pinned playwright-core from apps/web.
MOBILE_URL=http://127.0.0.1:8765 node e2e/smoke.mjs
```

The commands above use a POSIX shell. On PowerShell set each variable with `$env:NAME = "value"` before the command. Export Expo Web with the two public URL variables empty and no local dotenv overrides. The isolated API serves the client on loopback. Browser scenarios write test data and require a disposable seed.

- Run `node e2e/gates.mjs`, `node e2e/lists.mjs` and `node e2e/push.mjs` against separate fresh servers. These include simulated load and failure states, long lists and fake notification permissions.
- Add `--simulator` only for `node e2e/audit.mjs`. It captures masked day and night screens at 360 × 800 in `e2e/.tmp/review` or `YONDO_AUDIT_DIR`. It exercises the same booking with two accounts. Set `MOBILE_RECEIPT_ONLY=1` for only the receipt and safety steps. Keep the outputs private.
- Run `node e2e/links.mjs` on a fresh seed with no website configured. For the second check, build the Web app and serve it through another isolated `e2e/server.py` on port 8740. Export Expo Web again with `EXPO_PUBLIC_WEB_URL=http://127.0.0.1:8740`, restart the mobile seed on 8765, and set `WEB_URL=http://127.0.0.1:8740` for the script. The test checks guest, customer and companion entry points, including a new browser session for Studio.
- Use only synthetic fixtures and loopback URLs for `header-and-delete.mjs`, `parity.mjs`, `walkthrough.mjs` and `photos-likes-cards.mjs`. Their file headers list the variables. Set `AFTER_ONLY=1` to check just today's header and deletion confirmation. Set `YONDO_E2E_PHOTO_STUB=1` only with the local in-memory server and a synthetic PNG. The recording requires Playwright's FFmpeg. Keep all media private, including masked outputs.
- A successful Expo Web run is browser evidence. Test the Android binary, its actual backend and delivery separately.

`e2e/smoke.mjs` uses a 390 px phone viewport and the English UI. It covers:
- discovery;
- sign-in;
- the booking with exactly 5 fields and the Tashkent to UTC conversion for a future slot;
- a report sent with `booking_id` only;
- the companion accepting the booking;
- payment answering 503, shown as unavailable and sent with the same idempotency key twice;
- language, alphabet and night theme switching;
- axe checks for serious and critical WCAG A/AA findings;
- no horizontal scroll;
- no console errors;
- profile photos through the picker (upload a PNG, make main, delete), "Yoqdi" like/unlike, the filters sheet with
  sort, chips and clear all, and the card feed (Saqlash / Keyingisi).

**Photos, likes, filters, cards** (owner, 2026-11-14): the same screens as the web. Profil → Rasmlarim
(`src/screens/MyPhotos.tsx`, photo picked with `expo-image-picker`, library only: camera and microphone permissions are
blocked in `app.json`), "Yoqdi" (`src/likes.tsx`), a filters sheet + sort + view switch on Kaşf (`src/screens/Discover.tsx`)
and the card feed (`src/screens/CardDeck.tsx`). The rules (6 photos, types, 10 MB, optimistic like) are imported from
`apps/web/src/lib/photos.ts`. 360 px web | mobile screenshots, day and night: `docs/photos-likes-cards/`
(`e2e/photos-likes-cards.mjs`).

Physical iOS and Android acceptance and an actual Firebase delivery require separate evidence.
