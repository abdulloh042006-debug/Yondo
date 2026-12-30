# Yondo cloud integration review, 27 December 2026

## Provenance

This review branch is `codex/yondo-integration-review-2026-12-27`. It starts from the cloud work and selectively integrates the applied laptop changes. No production data, deployment, billing change or live charge is involved.

| Source checked on GitHub | Revision | Evidence |
| --- | --- | --- |
| `main` | `a279e48` | Left unchanged. |
| `codex/recovery-web-admin-audit-2026-12-20` | `6e6da36` | Common recovery base. [CI #183](https://github.com/abdulloh042006-debug/Yondo/actions/runs/50631087954) passed. |
| `codex/yondo-product-audit-2026-12-26` | `bf9c18d` | Six cloud commits. [CI #184](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52040056138) passed all five jobs. |
| `backup/laptop-2026-12-27` | `74740b8` | Two commits. The first, `a94fba5`, contains the cumulative 26 December changes. The second records historical archives. |

I reviewed the backup report, the laptop snapshot manifest and the owner's 26 December test history. The 26 December changes supersede the 24 December patch. The archived snapshots target different bases and remain on the backup branch. I excluded old patches and private evidence. The historical Web result of 203/204 and historical browser and PostgreSQL results are separate from the runs below.

The integrated change in `f5ba41d` restores the pending deletion queue separately from history, the admin links, and the Studio review and draft safeguards. The queue test is named `test_admin_deletion_queue.py`. The Uzbek, Russian and English dictionaries retain the cloud checkout messages, and the dashboard uses test-payment wording. FastAPI exported `docs/openapi-v1.json`, then `npm run gen:api` regenerated `apps/web/src/api/schema.d.ts`. Both contracts also contain the owner-only device read endpoint from `afdd384`.

## Reproduced issues and focused checks

All browser writes used disposable loopback DEMO accounts. Database concurrency checks used an isolated PostgreSQL 16.16 instance. Never point these tests at an existing application database.

| Finding | Fix and focused evidence |
| --- | --- |
| The previous settings test waited 30 seconds for the off text. The standalone shell actually returned denied after the grant request. | Reproduced after OTP sign-in in Settings. Assert the denied state first. Chromium with granted permission and the shell with an explicit test permission override then exercise the switch, service worker, real API PUT 200, reload and DELETE 204. PushManager is simulated. Live delivery remains a separate check. |
| Delayed or duplicate session refresh could overwrite a new account, replay a write, or discard a session on a transient failure. | `d055b81` shares refresh per session, rejects stale responses and offers retry when the profile is unavailable. Five Web test files passed 41/41, including account switches, consent failure, sign-out, settings and role gates. |
| A browser or phone could show an old device registration as active. Duplicate first registrations could race. | The device lookup checks the active owner and omits endpoints and keys. The delete condition checks ownership in the write. Twelve SQLite push tests passed with one PostgreSQL-only skip. Two focused PostgreSQL cases passed, including four concurrent PUTs producing one row. |
| A password-gated first login refused the explicit consent write, so setup could return to the gate before checkout. | Only the explicit consent write is available during setup. Consent history still requires setup. The age gate remains enforced. The focused registration test and all 12 DEMO tests passed after tightening the read path. |
| A checkout could return a link after suspension, a role change or session revocation. | Reproduced three failures. `51d884c` checks again before disclosing a link. Focused payments passed 25 SQLite tests with two PostgreSQL-only skips and 18 PostgreSQL cases. Retry applies only to a failed attempt. The test-only 5% companion commission is unchanged. |
| Studio lost unsaved application and profile text on tab changes. | Reproduced two draft losses after the laptop integration. `f31a9b6` keeps the editor for that signed-in Studio visit, with no automatic write or local persistence. Studio passed 9/9. The pending deletion regression passed on SQLite and PostgreSQL. |
| Lazy images expired offscreen. A short-lived animation class and slow frame sampling made the browser run unreliable. | Recovery baseline passed 74/78. The next full run passed 77/79 including the new denial check, photo fallback and the 360 px header. Two opening animation checks still failed in that run. |

## Follow-up verification, 28 December

| Risk and reproduction | Change and result |
| --- | --- |
| Open discovery at 360 px with the dock visible. Filter, inspect a public card, then repeat as a blocked account. | The first card fits above the dock. Eligibility and visibility are batched. The query sample fell from 35 SELECTs to seven or fewer. Both sides of a block are excluded. Public product reads also omit vendor account IDs and moderation notes. Stock and age checks apply to the shelf, cart and test checkout. |
| Try a second chat ticket redemption, a revoked session and a read while the tab is hidden. Load older messages tied on timestamp. | The API binds tickets to active sessions and consumes them once. Message history pages use a stable cursor. A hidden tab no longer marks a message read. Notifications acknowledge independent messages separately. Old delivery failures cannot disable a newly reassigned push subscription. |
| Open the admin application queue, select All, reload and reach the 26th record. Compare totals with the queue. | Filters persist in the URL and pages use one lookahead record. Dashboard counters come from server aggregates. Focused counters passed 12/12 on both databases and the responsive Web checks passed 15/15. |
| Enter 2003-02-29. Check DOB bounds on 2028-02-29 UTC and the birthday of someone born 2008-02-29. | Invalid input is rejected. The latest eligible date is 2010-02-28. Age is 17 on 2026-02-28 and 18 on 2026-03-01 UTC. Focused tests passed 18/18 in UTC and Asia/Tashkent and eight API checks passed per database. Server policy remains authoritative. |
| Edit a city, cancel and reopen. Save a different city, then reopen and reload. | The first action sent no update. The second sent one PUT with city and gender. DOB and computed age stayed out of the write. Profile masks the phone and the owner can read it in Settings. Profile does not manage roles, Studio, sign-out or deletion. |
| Switch languages and Uzbek spelling modes. Use Tab, Shift+Tab and Escape in each picker. | Selection, persistence and keyboard checks passed. A 360 px customer Settings page measured 3,837 px before the compact selectors, 2,790 px at the first revision and 2,702 px at `c704f1a` after removing repeated signed-in footers. Both picker backgrounds changed from transparent to opaque in eight day/night measurements at 360 and 1440 px. |
| Hold the consent GET indefinitely on a signed-in account. Try to open Help. | The signed-in footer change removed the last link during loading. A failing React check reproduced it. The gate now exposes Help and retry while protected data stays unmounted. The isolated browser opened the emergency section and SOS dialog without calling or sending anything. |
| Accept a booking, refuse a test payment, reload, retry, then cancel after success. | Customer and companion saw the settled receipt and the explicit simulation label. A short tap sent no cancellation and a sustained press sent one. The screen reader path required a second action. No obsolete failure toast survived. The companion never received the checkout URL. The 5% beta fee stays in integer minor units. The refund flag marks a review only. |

### Test boundaries and commands

- The first complete browser pass after the 74/78 recovery run was 81/81 at `b86bd2f`. The Settings regression run at `185e236` passed 82/82. [CI #193](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52351785027) had a test synchronization failure in chat. [CI #194](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52353025834) passed all five jobs after the test awaited the read effect.
- The full API source at `a43c260` passed 625 PostgreSQL tests, 610 SQLite tests with 15 PostgreSQL-only skips, and 12 DEMO tests. Run `python -m pytest -ra` in `apps/api` using an empty isolated database. With both test database variables pointed at that same PostgreSQL instance, Alembic reported `20261227_0031` and `alembic check` detected no new operations. Two dependency warnings concerned Starlette TestClient and Alembic path parsing. No migration or demo server change followed this run through `80e76e6`.
- [CI #195](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52354276238), [#196](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52411587724) and [#197](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52412139835) each passed all five jobs. Independent Web tests passed 294/294 at `c704f1a` including the phone mask and empty inbox. Consent and notification checks passed 17/17 after the loading correction.
- In `apps/web`, run `npm run build`, then `npm run e2e`, `npm run e2e:payment` and `npm run e2e:audit` as described in the Web README. The audit uses a fresh seeded local API per theme and width. It masks fields and saves route templates in a private manifest. Inspect the evidence before sharing. Keep test databases, OTPs, browser profiles, private captures and push data out of Git.
- `npm run e2e:push` exercised Firefox's native subscription, encrypted loopback delivery to the service worker with the page closed, the notification text and link, and unsubscription. The public Chromium subscription timed out. The external Mozilla transfer was denied and was not attempted again. Public delivery and Android FCM remain unverified by the relay.

## Web matrix and Expo Web, 29 December

The exact source and isolated server for the Web matrix were `03d0c63dd6fe1505acf1c343ed35a00bd47ea473`. All 848 tracked file hashes matched that commit. The 83-scenario Chromium run passed. The Admin Received tab now says there have been no receipts instead of describing pending payments. The regression failed before the change and the focused suite passed 16/16 after it. The capture now awaits a settled SOS queue.

| Theme | Viewport | Verified PNGs | Overflow |
| --- | --- | ---: | ---: |
| yondo | 360 × 800 | 111 | 0 |
| yondo-tun | 360 × 800 | 111 | 0 |
| yondo | 1440 × 900 | 111 | 0 |
| yondo-tun | 1440 × 900 | 111 | 0 |

Checked dimensions, route templates, roles, screenshot hashes and OCR for each private PNG. The 222 pairs had no document height difference above 35 px. Rechecked changed states visually, including both SOS queues and both payment tabs. The sole OCR alert was the 150 000 UZS price of a DEMO request. The review used disposable accounts and a synthetic photo. This screening cannot guarantee that arbitrary user content is safe to share.

- [CI #199](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52459414672), [#200](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52459558812) and [#201](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52460761421) each passed 5/5. API and migration sources are unchanged since the 625-test PostgreSQL run.
- The initial Expo Web smoke run passed 17/19. Its payment and private photo wording assertions were obsolete. Another run exposed a startup race. The updated test waits for the account response, verifies that a pending booking has no checkout, retries the same unavailable payment with one key and exercises photo upload, the five-minute link warning, main-photo selection and deletion. All 19 passed on the isolated API with no payment provider.
- At `9f133f6`, seven access scenarios passed. They cover waiting for the session, stalled, malformed and required consent, password setup, missing date of birth and the restricted account. Two account states use controlled responses. The test only opens the emergency dialog. Four additional list scenarios failed before `8a09a2c` and passed afterwards. They use a seeded login and booking detail with simulated longer lists, reordered requests and an interrupted read. The badge and inbox now refresh together. The 19 smoke, seven access and five fake push checks were green on the same Expo Web export.

## Mobile browser checks and the Web retest, 29 December

The checkout, mobile application and disposable FastAPI server used `cd4cc598b8c84caf43857f3878f8086885ccba4d`. The client was an Expo **Web** export. Only the two-account audit used the payment simulator. A fresh no-provider server was used for the independent 503 smoke scenario. No money moved. No screenshots, tokens or OCR transcripts are tracked.

| Reproduction | Result |
| --- | --- |
| Navigate past 50 bookings, open booking 51 and go back. Change a search while an earlier page loads. Trigger a failed automatic card fetch. Mark all notifications read and navigate before the response. | All five scenarios passed, including the individual gift read, failed request and retry. The failed automatic fetch waits for an explicit retry. Earlier network data cannot replace a newer view. |
| Start on a 360 × 800 screen in Uzbek, Russian and English. Compare Yondo day and night with no profile photo. | On the recorded seed the first card ended at 672, 670 and 672 px respectively. Navigation began at 733 px in both themes. The original English card reached 1,187 px. All 60 private images matched their SHA-256, route pair and dimensions. No horizontal document overflow or OCR privacy flags were found. |
| Edit a city on Profile and cancel. Reopen and save. Use the single gear to open Settings. Test both dialogs with reduced motion, Enter, Tab, Shift+Tab and Escape. | Cancel restored the original value with no write. Save sent only city and gender once. The former nested dialog could ignore Escape. One dialog now owns focus, keeps Tab inside and returns focus to the opener. English, Russian, both Uzbek spelling modes and selected labels worked. Uzbek 1995 and Yondo night survived a reload. |
| Accept as the companion, reject a payment as the customer, reload, retry and confirm. Inspect both clients, cancel, then block and unblock. | No checkout was offered before acceptance or to the companion. The retry had a new ID and link. The 5% fee used integer tiyin, rounded half up. Both receipts cleared the failed status. A 350 ms press and the negative assistive choice sent zero cancellations. A 1.8 s hold sent exactly one. Both clients showed a manual review with no charge or refund. The assistive block required an extra action and sent one PUT. |

**Interrupted checks.** One concurrent run passed 14/19 on Expo Web. The Profile assertion stopped the sequence and four dependent checks timed out. That log did not distinguish which assertion failed. A separate run on the byte-identical export passed 19/19. Subsequent checks wait for the heading and its ancestors to become opaque, and report file and line numbers and axe rule counts without printing account data.

**Rausch.** The Web browser suite at `fd04628` passed 82/83. A six-second animation wait ended before the accessibility scanner ran on the audit page. Six isolated transitions from admin safety to audit then passed. At `cd4cc59` the Web source and API were unchanged. A focused production build ran the 16 Rausch public, signed-in and admin page scans, with the theme asserted before and after each scan and the visible audit filter checked. All 16 passed the axe WCAG 2 A/AA serious and critical checks. The original timing failure was not reproduced in isolation. A new full run from the exact `cd4cc59` archive matched all 857 Git blobs and passed **83/83** together, including the two login scans recorded only in the JSON summary. Automated checks cover only a subset of accessibility requirements.

**Local links and evidence helpers.** The Web target was either unset or a second loopback server. Guest, customer and companion checks all passed in each configuration. Legal links opened the correct pages when configured. Studio appeared only for the companion and required an independent Web login. The new tab had no opener, mobile session keys or credentials in its navigation request. After an independent reviewer flagged the old helpers, the walkthrough uses a pre-established DEMO session off camera and explicitly reopens the theme picker. The updated capture tools exercised eight current header and confirmation states, 15 Web/mobile pairs and eight additional photo, filter, card and like pairs. The two clients used separate seeds, so recommendation ties can produce different first cards. The image object was served by an explicit test-only PNG fixture after the real private download endpoint granted access. The comparison also showed that the Web language placeholder suggested a list and that Apply could fall below the visible area at 360 px.

## Discovery filter follow-up

Open the Web home page at 360×800 in Uzbek 1995 and select Filters. Previously the bottom of Apply landed at y=883 while the sheet ended at y=788. After `4d24309` the bottom is at y=773. Only the options scroll. The language hint now shows one example code because the API compares one language at a time.

The first axe check reported no serious or critical issue. Measuring the placeholder separately exposed a 3.68 to 1 ratio on Yondo night and 4.41 to 1 on Gul. The filter fields now use the theme's muted ink and a stronger outline. Recorded placeholder ratios on the finished build were 11.39 on Yondo, 8.84 on Yondo night, 7.85 on Gul, 7.46 on Rausch and 7.19 on Stone.

Reproduce from `apps/web` at `0440f30` with `npm run build`, then `npm run e2e:filters` using the API Python and Chromium settings in the Web README. The initial exact-name selector missed the age shown beside a name, so the test now locates the public profile link. All 32 cases passed with the production build and an isolated FastAPI instance. The matrix covers 320×568, 360×800, 680×360 and 1440×900, day and night, Uzbek 1995 and 2026, Russian and English.

Each case checks the translated submit button before scrolling and at the last field, the language example and its text and border contrast, Shift+Tab, Escape and focus return, and an axe WCAG 2 A/AA scan for serious or critical errors. A three-decimal price disables Apply. Entering ` uz ` and `50 000` sends `language=uz` and `price_max_minor=5000000`. HTTP 200 returned only DEMO Jasur and the UI dropped DEMO Madina.

The discovery stage of `e2e/audit.mjs` produced eight fresh masked images per theme and size at 360×800 and 1440×900. All 32 had zero horizontal overflow. Offline OCR flagged three images for a six-digit number. In all three it read the example price `200 000` as one number. The captures remain private.

**Keyboard simulation after review.** Reducing only the visual viewport first failed at 320×568. The filter overlay now listens for visual viewport resize and pan events while mounted. A new `e2e:filters` run passed 32/32. The 24 smaller cases simulate a 32 px pan and visible heights of 278, 410 and 180 px respectively at widths 320, 360 and 680. The test checks both the focused price input and Apply against the visible area and tests the button again after restoration. The eight desktop cases retain their regular viewport. The discovery capture stage passed again at both widths and themes with the same three OCR price alerts. These are Chromium layout simulations. Physical keyboards, mobile browser chrome and real software keyboards need separate checks.

## Account locale and Android preparation

On the first rendered account screen the listener previously ran in a passive React effect. A controlled selection between commit and that effect missed the first profile PUT. The new test reproduces the same request count seen in [CI #207](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52631939247). It cannot establish exactly how the hosted test was scheduled. The subscription now runs during layout. The queued update is still discarded if the session ends. Web tests passed 297/297, followed by 83/83 browser scenarios at `0ceff73`, including all five themes. [CI #208](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52632877646) passed all five jobs at `2221480`. The latter commit changed only mobile files. Its Expo Web build passed the 19 smoke and seven gate scenarios.

Before `2221480` the main Android manifest already blocked the microphone and camera. Expo still requested overlay, legacy storage and background playback permissions, though Yondo uses the system photo picker and plays its in-app sound only in the foreground. The prebuild checker failed on that project and passed after the changes. The main manifest went from eight active permission entries to three before library merging. The saved notification sound matched the bundled asset. SecureStore backup exclusions remained enabled. Adding the SDK-matched system UI module removed the Expo warning and produced the `automatic` style resource.

The [review commands](../../apps/mobile/README.md#isolated-android-review) require an independent package, a fixed loopback origin, no dotenv and no Firebase configuration. The normal project refused preparation. The review build generated a loopback-only cleartext exception. The Android Hermes export contained the loopback origin and no public demo hostname. The isolated API fixture created a disposable account, accepted the current test consents, set the language and checked FCM was disabled. The workspace is Linux x86_64 without `/dev/kvm`. APK and device checks are tracked separately.

## Isolated Android review, 30 December

The [Mobile APK workflow](../../.github/workflows/mobile-apk.yml) uses a separate opt-in path for this check. The source is the integration branch. The regular preview job was skipped. The two Ubuntu x86_64 runners compiled individual release APKs signed with test keys. Both builds use a separate review package, `uz.yondo.app.review`, with the `yondo-review` URI scheme. The API and Web origin are both `http://127.0.0.1:8765`. The only cleartext exception is the numeric loopback host. No public demo, Firebase credentials, production signing key or external payment provider was used.

**Build regressions.** In [#62](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52665874829) the runner did not put SDK Manager on PATH. The review job now calls the installed command directly. In [#63](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52666193206) both Gradle builds succeeded, then the verifier failed to find a literal XML filename. Neither run published an APK. A local Android SDK fixture reproduced resource shortening. The checker now follows the merged manifest's resource ID and verifies the compiled XML. It accepted the original and shortened versions and rejected eight unsafe or ambiguous configurations, including a second host and an alternate configuration. The ELF check reads the machine type in every packaged native library.

**Cleanup.** A complete login fixture left a disposable SQLite database on disk after the API port closed. Uvicorn replayed SIGTERM after graceful shutdown, bypassing Python's temporary directory cleanup. The test server now exits through that cleanup. A second private temporary directory confines the Android child process. The new assertion caught the old leak, then passed with the fix. Separate runs checked the temporary database, simulator and explicit database arguments. The requested explicit database survived and all three test directories and listeners were gone. The production server was unchanged.

[CI #209](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52665532364), [#210](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52665833425), [#211](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52666176043) and [#212](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52667516186) each passed all five regular jobs. APK compilation and installation have separate checks below.

### Downloaded APK verification

[Mobile APK #67](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52773162539) rebuilt both isolated packages after the shared translations changed. The app, Web, API, seed and test harness all came from `f0f45d30cb9a72bc034aec3f8ab159b1469cffec`. The API source tree was identical to the previous build. Use the [isolated Android commands](../../apps/mobile/README.md#isolated-android-review) to reproduce the check with a temporary database. These review builds need that local backend.

| APK | Bytes | SHA-256 of the APK inside the ZIP |
| --- | ---: | --- |
| [arm64-v8a](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52773162539/artifacts/18251046042) | 25,425,833 | `2dcf8c14ea10a575f7e3bbbb0456b3dbd11989815ad51e0c5cc2fe379028aa58` |
| [x86_64](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52773162539/artifacts/18251045933) | 26,051,148 | `fd082ae1b91b638c23078983aec566c63b77bdae4f642ba7e94c8e7126ca786f` |

GitHub listed the archive expiry on 6 January 2027 at 14:53 UTC for ARM64 and 14:52 UTC for x86_64. Both downloaded archives matched GitHub's ZIP digests. The extracted files matched the builders' SHA-256 values. The APKs passed independent v2 signature, ELF and ZIP alignment checks. Each contained 19 single-ABI native libraries with all direct dependencies resolved and 16 KiB page alignment. The final network policy in `res/RZ.xml`, SecureStore backup exclusions, permission set, notification sound and SDK 24 minimum / 36 target were verified on both binaries. Neither package requested overlay, camera, microphone, broad storage, media read or foreground audio service permissions.

Both APKs contained the same 2,033,188-byte Hermes bundle with SHA-256 `f67b1765242202808408fabee766c1ca0abf9237fa5df666debb880decbadc23`. The executable portion matched an independent release compilation from the checked-out source, excluding the header and footer digest fields. Compared with #64, 809 of 811 extracted files per ABI were identical. Only the JS bundle and resources table changed. The only changed table entry was React Native's build-host development server string. The non-debuggable APKs still use the fixed loopback API and identical network policy.

### Android emulator acceptance

[The x86_64 job](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52773162539/job/163342844416) passed on the first attempt. It booted a fresh API 35 Google APIs emulator with a Pixel 5 profile, 720 × 1600 display and 320 dpi. Airplane mode was enabled. The test used `adb reverse tcp:8765 tcp:8765` to reach the disposable API on the same runner. It sent `KEYCODE_ENTER` to simulate the physical key. The harness checked that Firebase was off and registered a synthetic customer with the current test consents. No payment simulator was needed.

| Step | Hardware Enter in the password field | On-screen Sign in button |
| --- | --- | --- |
| Separate fresh installation, temporary SQLite and anonymous DEMO discovery | PASS | PASS |
| Password session, live app and English Favourites, Bookings and Profile tabs | PASS | PASS |
| English discovery result and Bookings list with a seeded Details action | PASS | PASS |
| Open Settings from Profile and select Yondo night | PASS | PASS |
| Force-stop, relaunch and reopen Settings with session, English and night theme retained | PASS | PASS |
| Choose Russian, check Избранное and open Поиск with a DEMO result | PASS | PASS |
| Remove the dedicated tunnel, uninstall the review package, stop the API and remove its temporary database | PASS | PASS |

Each submission produced the allowlisted state markers `favourites,bookings,profile,app-visible,password-session` and a running app process. The signed-in dock and booking assertions were retained through the fix. The test opened the booking list. It did not create a booking, move money or exercise an external push provider.

[The ARM64 job](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52773162539/job/163342844963) built and checked the package. Installation on physical ARM64 hardware and Firebase delivery remain unverified. The normal public preview job was skipped. Keep the project in Phase 19 while hardware and delivery checks remain open.

**Same-revision regression.** [CI #215](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52718467221) passed all five jobs. This includes 300 Web tests in 49 files, 610 SQLite tests with 15 PostgreSQL-only skips and two warnings, 12 demo harness tests and eight targeted PostgreSQL cases. The Expo Web production export passed 19 smoke scenarios and seven access checks. The Web build and disposable API ran from an archive matching all 863 tracked files. All 83 Chromium Web and Admin scenarios passed, including both login accessibility checks, the language switch, both Uzbek spelling modes, the booking and SOS flows, and the public and admin axe scans for all five themes. The API and Vite listeners closed and the temporary test database was removed. The separate filter suite passed all 32 combinations of 320, 360, 680 and 1440 px, day and night, both Uzbek spelling modes, Russian and English.

### Superseded Android build and failure

[Mobile APK #64](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52667537071) built and uploaded the original pair from `e29ac6de5a661eab3f090eeccab085f46ed22876`. The isolated API and Web source was also `e29ac6de5a661eab3f090eeccab085f46ed22876`. The Android runner used the existing synthetic customer, temporary SQLite, required password setup and test consents. The payment simulator was off for this sign-in test. No live integration was enabled.

| APK | Bytes | SHA-256 of the APK inside the ZIP |
| --- | ---: | --- |
| [arm64-v8a](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52667537071/artifacts/18206097593) | 25,425,517 | `fadb322d49061b27a1813a4edb827c20898e7cc8843884a54c04aca2afe30e56` |
| [x86_64](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52667537071/artifacts/18207135815) | 26,050,828 | `22cdfefa02312a112074b99856b91e402854db5d22f29fc536c80a85f725bf98` |

Both downloaded archive hashes matched GitHub's ZIP digests. The extracted binaries matched the workflow's APK digests above. GitHub listed the archive expiry as 6 January 2027 at 03:08 UTC. The two embedded Hermes bundles were byte-identical. Each APK passed v2 signature verification, 16 KiB ZIP alignment and all 19 ELF architecture and load segment checks. Every direct native dependency was packaged or was a standard Android system library. The minimum SDK was 24 and the target was 36.

The compiled manifests point at the shortened network resource `res/RZ.xml`. Both have the loopback policy, SecureStore backup exclusions and the original notification sound. The verifier found no camera, microphone, overlay, broad storage, media read or audio foreground service permissions. The merged manifests include notification, biometric and fingerprint permissions from dependencies. A declared permission does not prove use. Android push was disabled in the client and the test backend.

**Device boundary.** In #64 the ARM64 build passed. The x86_64 job booted a fresh API 35 emulator, installed and launched the signed package and displayed a DEMO result via an isolated reverse tunnel. Its first signed-in dock assertion after the Enter key failed before it opened any favourites screen. Nothing in that log identified the resulting screen or proved a successful login. Neither a physical ARM64 installation nor Firebase delivery was tested.

### Why the app closed after sign-in

[Replay #65](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52716075360) used the same x86_64 APK from #64. Enter established a password session. A port probe then rejected the second fixture while the first socket was in TIME_WAIT. The revised probe uses SO_REUSEADDR followed by bind and listen, as Uvicorn does on Linux. It still rejects an active listener. Two consecutive disposable servers passed locally. [CI #213](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52716052413) and [#214](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52717627915) each passed all five jobs.

[Replay #66](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52717654066) verified that the original APK digest and application sources still matched. The harness at `873c0f8` exercised a simulated hardware Enter key and the explicit Sign in button separately. Each used a fresh installation and database. Both reached guest discovery, created a password session, lost all app controls and stopped with a React Native JavaScript TypeError. The first signed-in tab check failed before a tap on Favourites. The diagnostic output contains only known state flags and numeric bundle offsets.

The first position in both component stacks, 801586, mapped to DiscoverScreen. The locally rebuilt Hermes bytecode matched the original outside its source digest and footer. These positions describe the React component stack. The translation tests isolated the failing call separately. The native Hermes and DEX files in both old packages had date and number formatting but no PluralRules symbol. Discovery renders a translated count when results arrive. Removing just Intl.PluralRules reproduced the exception at the plural selector in `apps/web/src/i18n/index.tsx` for English and Russian. The initial translation run passed 11/13.

The shared formatter in `a69b172` keeps the platform rules when available and falls back to the CLDR cardinal categories for English, Russian and Uzbek. The language and account checks passed 21/21. Independent checks compared 2,015 inputs in each of the three languages under four runtime configurations, with 24,180 matches. There was no change to the password, consent or role checks.

With Intl.PluralRules disabled in Chromium, the earlier production Expo Web export at `2221480` failed after HTTP 200 in all four combinations of English, Russian, Enter and the Sign in button. Its mobile UI and translation source match #64. The first comparison of the new export timed out waiting for the English login response. Three repeats at the original timing passed all six language and Enter cases. The cause of the first timeout remains unconfirmed. The paired retest registered both response checks before submission. It observed HTTP 200 on login and discovery and verified the correct localized count, a DEMO card and a signed-in tab in all four cases. These are browser controls. The native checks use the packaged Hermes runtime.

## Scope

[Issue #60](https://github.com/abdulloh042006-debug/Yondo/issues/60) tracks the browser and visual work. Intermediate passes above establish individual fixes. They do not establish launch readiness or a completed hardware test.
