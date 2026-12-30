# WORKLOG — read this first, update it last
Newest entry first. Template at the bottom. Labels: PASS / FAIL / BLOCKED / NOT IMPLEMENTED / OUT OF SCOPE.

## Status snapshot (S37, 2026-10-28)
- Branch `design/prototype` (other chats push to it too: `git fetch` first). This chat pushed `47e1bd7` (api_dir fix) and `814684f` (WORKLOG) before reading the S36 verifier rule; the independent verifier **APPROVED** them on 2026-10-28 (S38).
- Live demo https://yondo-demo.onrender.com (Render free, Oregon) on persistent Neon (org `yondo`, project `yondo-demo`, US West 2, pooling off): `PERSISTENT_MODE=on` in the logs, DEMO payment check 14/14 on it, **persistence verified** (the DEMO customer kept 4 bookings across the 814684f redeploy), on-screen OTP, `YONDO_DEMO_ADMIN_PHONE` set on 2026-10-29 (owner's own number, not stored in the repo).
- Last full test runs (verifier, 2026-10-28, SQLite): backend 336 passed + 9 skipped, demo harness 8, ruff + OpenAPI PASS. Older, not re-run since the S36 changes: web vitest 42, e2e 59/59.
- The owner has **no money right now**: Oracle sign-up stalled at the card step, DigitalOcean unfunded, no Telegram balance for other users' numbers.

## Next steps (priority order)
- **Cloud integration review, 2026-12-30.** Continue Phase 19 on `codex/yondo-integration-review-2026-12-27`. [Android #67](audits/2026-12-27-integration.md#android-emulator-acceptance) passed with the matching local API on x86_64. Physical ARM64, device accessibility and real push receipt remain open. Keep both backup branches intact. No public demo update.
000. **UI redesign (owner, 2026-11-18): phase 1 done** (S80): spec `docs/design/redesign-2026-11.md`, prototype `design-prototype/redesign/index.html`, brief `docs/tasks/2026-11-18-ui-redesign-brief.md` (owner answers override it). **Next: phase 2** = implement §8 of the spec in `apps/web` + `apps/mobile` after merging `origin/main` (with #44); verifier APPROVE, tests, 360 px screenshots, APK link per PR.
000a. **S40 (2026-11-05): `main` now = this line.** A separate cloud session had built a second implementation from the old Phase 6 `main` and merged it as PR #8; at the owner's decision it was reverted and `design/prototype` merged into `main` (PR "Restore the owner-reviewed line"). Only the parts this line lacks are ported from the reverted PR #8, one small PR each, respecting CLAUDE.md §4: (1) ~~S3/MinIO photo adapter~~ done (S41, `YONDO_STORAGE_BACKEND=s3`), (2) ID + selfie verification, (3) gifts/vendor backend gaps (keep booking+gift checkout 503, no invented fees), (4) Expo mobile app on the brand tokens. The reverted code stays readable at commit `e6fb008`. `ccr-15294129-n60ucy` (S39 WIP) is still outside `main`, pending its verifier.
00. ~~Set `YONDO_DEMO_ADMIN_PHONE` in Render~~ done 2026-10-29 (S38). **Owner:** sign in at the demo with that number (the code shows on screen) and open `/admin` to confirm.
00g. **Branches (S55, 2026-11-11):** the owner deletes the merged branches listed in S55 on GitHub (the session cannot). Port `codex/scheduled-meeting-reminders` and `ccr-15294129-n60ucy` in small PRs.
00f. **AI assistant (2026-11-10):** Phase A audit in `docs/ai-assistant/phase-a-audit.md`; decisions recorded in its §9 (no external AI provider in v1, retrieval-only answerer; retention: account rows until deletion, anonymous 90 days). Phase B = PR #23; next phase C (retrieval answerer).
00a. ~~Password login plan~~ **superseded by the owner's decisions of 2026-11-06** (`docs/product-decisions.md` §3/§6): the password is mandatory, 8–128 characters, scrypt; 5 misses lock for 15 minutes; 20 attempts per minute per IP; **no extra code on a new device**; codes for sign-up and reset come from the Telegram bot. Build it per that file (backlog item 2 of S49).
00b. ~~Verifier review of `47e1bd7`, `814684f` and the S37 notes~~ **done in S38: APPROVE**. CLAUDE.md follow-up done at the owner's word (generic memory path, handoff line updated).
00c. **When money exists:** domain → TezCheck cash desk + keys (`docs/payments-tezcheck.md`); server (Oracle Always Free needs a card hold, or DigitalOcean 12 USD/month, package in `infra/deploy/digitalocean/`); Telegram Gateway balance (Fragment/TON).
00d. **Code gaps for a real beta:** S3/MinIO photo adapter, identity verification, SMS fallback, ~~admin bootstrap command~~ (S46), Docker build check of the production package.
00e. Owner answers the 11 decisions in `docs/decision-brief-2026-10-28.md`; then ~~intro animation~~ (web done in S60; Expo version open) + onboarding + video.
00i. **Android push (S73, 2026-11-18):** owner creates the free Firebase project and sets `GOOGLE_SERVICES_JSON` (GitHub secret) + `YONDO_FCM_SERVICE_ACCOUNT_JSON` (Render) per `docs/push-notifications.md`. Web push needs nothing.
00l. **Gifts (S86, 2026-11-19):** owner decides how a shop contacts the recipient for real deliveries (in-app chat or masked phone) before real gift orders (`docs/gifts.md`).
00k. **18+ (S83, 2026-11-19):** owner sets `YONDO_AUTH_REQUIRE_DATE_OF_BIRTH=true` in Render (`docs/age-limit.md`).
00j. **Social login (S78, 2026-11-18):** owner sets `YONDO_TELEGRAM_LOGIN_CLIENT_ID`, `YONDO_GOOGLE_CLIENT_IDS` (Render), BotFather Allowed URLs and keeps the Google consent screen in Testing for now (Publish app later) per `docs/login-telegram-google.md`; then a live sign-in check. Mobile = phase 2.
00m. **Ad video 5 (S88, 2026-11-19):** C1 + C3 approved; Stage 2 docs + kit + C3 preview on `feat/ad-video-5`. Owner accepted the synthesized voice (no voicelab recordings needed, CLAUDE.md §7). **Owner:** generate the 8 images + 4 clips with `marketing/ad-video/flow-pack-c1-keyinroq.md` and upload them; confirm captions ON, the softer caption.md line and the end-card CTA. Then Stage 2b render + QC of C1 with the same voice.
00h. **Owner decisions (S60, 2026-11-13):** age limit of the service (agents recommend 18+); opening animation symbol (official symbol used; girih-strap Y only if he confirms it).
0a. ~~Telegram Gateway top-up~~ **not needed now** (owner, 2026-11-06): demo OTP goes through a free Telegram **bot**. The owner creates the bot with @BotFather when the server is ready and puts its token only in the host env. The Gateway stays as a paid option, used only with his permission.
0. **Owner: read `docs/decision-brief-2026-10-28.md`** (hosting, one app vs modes, screens, 10 decisions, intro/onboarding/video plan, demo wording, go-live gate) and answer its 10 questions; approve or change section 5 before any animation/onboarding/video work starts. Neon persistent DB (owner creates it) and the domain stay owner steps.
1. **Owner: revoke the GitHub token pasted in chat on S10** and set up env-based auth (`gh auth login` / credential manager / SSH / `GH_TOKEN`) so pushes need no pasted token. Then read the CI result for `design/prototype` and fix any failure.
2. **Owner/ops before publication** (`docs/legal/pre-publication-checklist.md`): operator name in Terms/Privacy; backup retention; schedule `python -m yondo_api.account.jobs` daily; then bump the document versions. Install `infra/jobs/` timer on the production host. **Next:** meeting check-in/start/end UI in web (makes SOS moderator signal reachable). **Backend decisions still open:** delivery-fee configuration schema; blocking by booking (reports by booking done in S23); profile→user id mapping (options A/B/C in `design-prototype/docs/03-decisions-and-contract.md`, unlocks customer-side report/block); CORS policy; whether to cap/stringify amounts > 2^53−1; apply `contract/openapi-v1.decisions.overlay.json` to the FastAPI models.
3. **Staging:** none documented. Obtain URL, test-login method (staging has no dev OTP; no SMS provider), payment sandbox, approved fee policy (`docs/04-staging-readiness.md`). Then add a read-only real-API contract check and an adapter that swaps the mock for the real client.
4. **Real clients:** web + admin exist in `apps/web` (S14); `apps/mobile` = Expo app (S44, PR #13; web-only parts listed in its README). Build only if ROADMAP authorizes; reuse `design-prototype/design-system` and `prototype/src/logic.js`.
5. **Quality gaps:** native Uzbek copy review (and native ru/en review of `apps/web/src/i18n`, S21); real iOS Safari/Android, Firefox/WebKit and screen-reader testing; logo symbol outlining, kerning, similarity/legal check; merch + presentation (P1/P2) not started.
6. Housekeeping: decide on `ruff format` (50 files drift, not CI-enforced); keep screenshots/reports regenerated only when UI changes.

## Session log
## Isolated Android APKs and password sign-in — 2026-12-30

**Build.** GitHub confirmed `e29ac6de5a661eab3f090eeccab085f46ed22876` and [CI #212](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52667516186) passed 5/5. [Mobile APK #64](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52667537071) produced ARM64 and x86_64 review packages with a loopback-only cleartext exception and Firebase off. Both downloaded APKs matched the hashes printed by the builders. The [audit](audits/2026-12-27-integration.md#superseded-android-build-and-failure) records their exact digests, signature, merged manifest checks and ABI verification. The isolated server now cleans the disposable database after termination.

**Investigation.** In #64 the x86_64 emulator reached anonymous discovery and stopped after password submission. The first expected signed-in tab was missing. In `d8d467f` the replay workflow compares source files and checks the original APK hash before installation. A separate sign-in button case uses another fresh install and database. [CI #213](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52716052413) passed 5/5. No raw screen, account details, test databases or APKs were added to Git.

**Cause and fix.** [Replay #65](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52716075360) revealed a socket reuse issue in the second test. [Replay #66](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52717654066) then reproduced a native JavaScript TypeError after both hardware Enter and the Sign in button. Both created a password session. Discovery crashed while rendering localized results. The shared formatter now handles Hermes builds without Intl.PluralRules. On Expo Web with that constructor unavailable the same four English and Russian cases failed before and passed after the fix. The usual Expo Web smoke passed 19/19 and access checks passed 7/7.

**Updated build.** GitHub confirmed `f0f45d30cb9a72bc034aec3f8ab159b1469cffec` and [CI #215](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52718467221) passed 5/5. The exact Web and API archive matched 863/863 files and passed 83/83 browser scenarios. [Mobile APK #67](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52773162539) produced the new ARM64 and x86_64 pair from the same source. The [review evidence](audits/2026-12-27-integration.md#downloaded-apk-verification) includes both APK hashes and the test configuration. Do not use #64 for acceptance.

**PASS.** All 32 filter cases passed. On the API 35 x86_64 emulator each fresh install opened a public DEMO profile list, signed in, displayed the seeded bookings, saved the night theme and restored the English session after a cold restart. Russian discovery then showed a DEMO result. Both Enter and the button passed. Both runs removed the tunnel, uninstalled the app and cleaned the temporary backend. The regular public preview was skipped.

**BLOCKED.** The ARM64 check covered the compiled binary only. The cloud had no attached physical device. Firebase was disabled and no external notification transfer was authorized. Phase 19 remains open. No merge or deployment.

## First language choice and Android prebuild — 2026-12-29

**Verified.** The Web check in [CI #207](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52631939247) failed at `4692815`. The sign-out test saw one request while expecting two. A new regression at the first committed account screen reproduced the same count. In `0ceff73` the shared Web and Expo locale listener subscribes before the screen accepts input. The original sign-out assertion stays in place. The two focused suites passed 18/18 three times. Web passed 297/297 and Chromium passed 83/83 with all 859 Git blobs checked against `0ceff733707227f2577fa223b1636019d3a3a9a7`.

**Android.** GitHub confirmed `2221480d0835dc5d82749e5fd4f36494e8be8fa7` and [CI #208](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52632877646) passed 5/5. Expo Web passed 19/19 and the access gates passed 7/7. Expo generated the Android system theme value and removed unused permissions. A separate review prebuild and a temporary API fixture passed. APK compilation, a booted emulator, a physical device and Firebase delivery each need their own evidence.

## Discovery filters on small screens — 2026-12-29

**Baseline.** GitHub confirmed `3f38b4d8009495c62cba2ad2aadeedcfb2a1d001` and [CI #205](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52582041209) passed all five jobs. At 360×800 the bottom of Apply sat 95 px below the visible sheet. In `4d24309` the options scroll independently. Apply now ends 15 px inside the sheet. The language hint shows one code as required by the API.

**Checks.** Web tests passed 296/296 after the layout change. In `0440f30` the placeholder and outline contrast improved. The build, lint on touched files and `npm run e2e:filters` passed. All 32 combinations used a local DEMO API. The discovery stage captured 32 masked images separately. Three OCR alerts matched the sample price. See [details](audits/2026-12-27-integration.md#discovery-filter-follow-up).

**Keyboard follow-up.** GitHub confirmed `13c6a2e0b999f2a099ee19008f9279f8de337986` and [CI #206](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52631235994) passed 5/5. Independent review highlighted that a phone keyboard may leave the layout viewport unchanged. A controlled visual viewport resize exposed an occluded field or submit button. The filter overlay now follows the visible area, keeps the active field in view and leaves pinch zoom alone. The browser test simulates viewport changes. Native keyboard testing is separate.

## Mobile safety, account controls and access checks — 2026-12-29

**Done.** Backed up the history and unread fixes in `a5de412`, responsive discovery in `fd04628` and the cancellation, block, Profile and Settings changes in `cd4cc59`. [CI #202](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52514173227), [#203](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52515664826) and [#204](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52578492433) each passed all five jobs. The independent reviewer approved all three checkpoints for the integration branch.

**PASS.** App and isolated backend both came from `cd4cc598b8c84caf43857f3878f8086885ccba4d`. Expo Web passed 19 smoke, seven access, five list and five simulated notification checks. Two accounts completed DEMO rejection, retry, success and cancellation. No cancellation was sent for a short press or the negative second step. A continuous press sent one. The independent state test passed 9/9, including Android state changes simulated in Node. A real Android test is still pending.

**Visual and regression evidence.** The 30 mobile day/night pairs and the eight authentication captures stayed private. All 60 mobile PNGs matched their hashes and dimensions. The [audit](audits/2026-12-27-integration.md) distinguishes the earlier 14/19 mobile run and 82/83 Web run from their follow-up checks. All 16 Rausch scans passed in a focused run. All 83 scenarios then passed together on `cd4cc59` (857/857 source files verified). In `5ee63ea` and `93652af` the screenshot tools gained loopback checks, redaction, current account steps and safer error output. All six link cases passed. No public demo, external notification provider or production system was used.

## Web matrix, mobile access and history — 2026-12-29

**Review correction.** The first list implementation could strand a reader on page two if an earlier read POST finished late. The independent check reproduced this for one notice and for Mark all. The strengthened browser suite passed three of four before the fix and all four after it. Reload now refreshes the currently mounted query. A delayed action no longer restarts an obsolete request after navigation.

**PASS.** The isolated Web and API build at `03d0c63` passed 83/83. All 444 masked screenshots matched dimensions, routes and hashes. Confirmed both desktop SOS queues settled and the Received tab has the correct empty state. The single OCR flag was a DEMO price. Review details are in [the integration audit](audits/2026-12-27-integration.md). The captures remain private. CI #199, #200 and #201 passed five jobs each.

**Expo Web.** At `9f133f6` Help remained reachable across seven account and consent states. The next four list scenarios failed, including a late discovery response and an unreachable booking on page two. All four passed after `8a09a2c`. TypeScript, Expo export, 19 smoke, seven gate and five simulated push checks also passed. Captured eight masked authentication views. All sessions used fresh loopback DEMO data. No external notifications, real checkout, SOS submission or device tests were involved.

## Web and Expo browser review — 2026-12-29

**PASS.** [CI #198](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52412946275) completed all five jobs for `5b15e5a`. The built Web app and isolated API came from that exact tree. All 83 browser scenarios passed, including access to Help and SOS while consent was loading. The previous 625 PostgreSQL checks still cover the same API and migrations.

**Visual review.** The `c704f1a` build produced 111 screens in each of four cells, day and night at 360 × 800 and 1440 × 900. All 444 private PNGs matched their recorded hashes, dimensions and route templates, with zero document overflow. Reviewed the 222 pairs and the single OCR alert, a displayed DEMO price. A desktop SOS queue still showed loading in one image. The Received tab used the Waiting tab's empty message. Preserve these findings when refreshing the captures. No screenshots or OCR text belong in Git.

**Expo Web.** The 17/19 baseline used two obsolete English strings. A repeat exposed a setup race when the signed-in dock appeared before registration. `8b745e9` waits for the actual account response. With the matching `5b15e5a` application and isolated API, all 19 smoke checks passed, including no checkout before acceptance, two unavailable 503 responses with one idempotency key, reporting, the five-minute photo link warning, upload, reorder and deletion. Five fake push checks passed. Eight masked password-screen captures succeeded across Web and Expo Web. These results cover browser builds. Native APK, device delivery and Firebase remain separate checks.

## Web privacy, test receipts and visual checks — 2026-12-28

**Backed up.** [CI #194](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52353025834) passed at `4d17930` after waiting for chat effects and restricting public product data and availability. Catalogue and privacy checks passed on PostgreSQL (52) and SQLite (50 with two database-specific skips). [CI #195](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52354276238) passed at `a43c260`. Independent results were 291 Web tests, 610 SQLite tests with 15 PostgreSQL-only skips, and 12 DEMO tests. Payment checks passed on PostgreSQL (24) and SQLite (22 with two skips).

**Browser.** A refused DEMO attempt followed by successful retry now has a single current receipt. The two participants saw a DEMO badge and explicit no-charge/no-refund wording after cancellation. The short tap sent zero cancellation requests and holding sent one. The assistive confirmation path also passed in the isolated 360 px pilot. The simulator and the 5% fee remain unchanged.

**Local evidence.** The first masked day pilot covered 111 Web and Admin screens at 360 × 800. It revealed text behind the language and appearance sheets. With `fe98da7`, the background alpha went from 0 to 255 on both sheets in both themes at 360 and 1440 px. All eight checks passed including Escape, focus return and width. Web build and lint passed. Keep screenshots, database files and test profiles outside Git.

**Next.** Run `npm run e2e` and `npm run e2e:audit` from a current Web build, review the paired private evidence and complete the full PostgreSQL run. Verify the native app last. External Mozilla push delivery remains blocked. The local Firefox test covers the isolated relay only.

## Cloud integration review — 2026-12-28

**Done.** `185e236` passed [CI #192](https://github.com/abdulloh042006-debug/Yondo/actions/runs/52292006758) and 82/82 Chromium checks on the isolated API. New commits `faa2410` and `398bd9c` reject invalid calendar dates, keep the UTC birthday boundary and discard cancelled Profile drafts on Web and Expo. The server still enforces 18+. The editor never resends an age derived from a birth date.

**Evidence.** Five initial failures covered impossible dates, the leap-year picker limit, cancellation, switching account and writing read-only age. The revised focused checks passed 18/18 in each of UTC and Asia/Tashkent. SQLite and PostgreSQL each passed the eight age tests. Real DEMO users at 360 px and 1440 px cancelled without a profile write, saved once, reopened and reloaded the saved city. A prior full local Web run on `185e236` passed 282/283 with a notification test still on the loading state. Awaiting the mocked consent and list requests passed 6/6 three times.

**Remaining.** Review the updated branch, masked screenshot matrix and paid DEMO cancellation. Check Android last. Native Firefox notification delivery and unsubscribe passed with a loopback relay. External Mozilla delivery remains blocked by the denied transfer. See [integration evidence](audits/2026-12-27-integration.md).

## S89 — Ad 6 «Yondo nima?» RU cut + optional character sheets in the Flow pack (2026-11-19) [cloud worker, Videochi 2]
Done: CEO asked for the C3 RU cut. `ad5/capture_c3.mjs` got `APP_LANG=ru` (whole run in the app's ru locale; RU badge removed; seed data via `ru-dict.json`, 2 new seed descriptions added), the chip-row box is now the union of the chips, `ad5/crop_c3.py` writes `crop-meta.js` (no hard-coded sizes), `ad5/c3.tpl.html` + `ad5/audio_c3.py` take `REEL_LANG` (RU texts, piecewise-linear scene stretch to 14.6 s), `ad5/tts_ru.py` (MMS Russian). Two RU MP4s (voice / no voice) sent to the owner's app; not committed. Flow pack: optional step 3a (character sheets R0xb/R0xc as Flow Ingredients, CEO request, commit 78ffd2a).
CEO follow-up: RU line 2 made pronoun-free («Компаньон: в профиле видно, чем заняться вместе.»), RU timeline 14.6 s; both RU files re-rendered and re-sent.
QC RU (both files, final): 1080×1920, 30 fps, H.264 + AAC 48 kHz stereo, 14.6 s; −14.1/−14.3 LUFS, true peak −1.9/−1.8 dBTP, no silences ≥0.4 s; blackdetect 0; `untranslated.json` empty; stills checked by eye. UZ re-rendered with the same code: 13.3 s, −14.1 LUFS, −1.9 dBTP. Not checked: transcript, real phones, a native RU read of the copy.
Next: owner's Flow uploads for C1 (same voice route).
Commit: branch `feat/ad-video-5`.

## S88 — Ad 6 «Yondo nima?» (C3) preview render + QC (2026-11-19) [cloud worker, Videochi 2]
Done: CEO asked for a C3 preview. Real captures from `apps/web` (`ad5/capture_c3.mjs`: card feed with the Tadbir filter, booking dialog meeting-place field + hint), cropped so no price is in any file; `ad5/c3.tpl.html` (kit), `ad5/audio_c3.py` (original synthesis, ducking), `ad5/mux.sh` (static gain + limiter). C3-V2 changed to «Hamroh: profilida xizmatlari ko‘rinadi.» (the card shows services, not languages). Two MP4s sent to the owner's app (no voice / DRAFT MMS voice); not committed.
Not done: C1 (waits for Flow uploads + voicelab VO); RU cut of C3.
QC (both files): 1080×1920, 30 fps, H.264 + AAC 48 kHz stereo, 13.3 s; −14.1/−14.2 LUFS, true peak −1.9/−1.8 dBTP, sample peak 0.80, no silences ≥0.4 s; blackdetect (pix_th 0.02) 0 segments (the 0.9 s ink-ground line at 10.3 s is intentional); stills checked by eye (captions clear of the content, chips enlarged ×1.55 for phones). audio-ears' "clipped samples" count is an artefact of its mono downmix (two identical channels summed → 1.13); the stereo file peaks at 0.80. Not checked: speech transcript (no Whisper model here), real phones.
Env notes: capture needs `pip install -e apps/api aiosqlite`, `redis-server` on :6379, `npm ci && npx vite build` in apps/web.
Commit: branch `feat/ad-video-5`.

## S87 — Ad video 5, Stage 2 (part 1): scripts, full Flow pack, capture list, kit, DRAFT VO (2026-11-19) [cloud worker, Videochi 2]
Done: CEO approved C1 «Keyinroq» ro‘yxati + C3 «Yondo nima?». `scripts/05-keyinroq.md` (32 s storyboard, VO, captions, capture list, motion/sound specs, adaptations, QC list) and `scripts/06-yondo-nima.md` (12 s, motion + app only); list items mapped to the app's real categories (Tadbir, Sayr, Kino, Kofe); interests are not shown (not shipped). `flow-pack-c1-keyinroq.md` + `.html` (8 reference images, 4 video shots, per-shot negatives and checks; phone copy as a private artifact). `kit/` (logo, end card with 18+ and a CTA placeholder, captions, stamp, tick, shake; build + render scripts). `server_video.py`: `AD5_SERVICES=1` adds event/cinema services to the seed. `ad-policy-ask.md` (questions for Meta/TikTok/Google, truthful self-description). `marketing/social/caption.md`: «faqat jamoat joylarida» softened to a recommendation (marked, owner to confirm).
Not done: app captures, final render and QC wait for the owner's Flow uploads (CEO: stop here). C3 can be rendered without them.
Next: owner generates R01–R08 and s02–s05 with the pack; owner confirms captions ON, the caption.md line, CTA text; then Stage 2b (capture, edit, mix, QC, RU cut).
Blockers: DRAFT VO only: edge-tts BLOCKED (proxy has no WebSocket); MMS (CPU, robotic, one voice) used for timing; audio not committed.
Evidence: kit demo stills rendered (list hook, stamps, caption, end card) and checked by eye; flow pack HTML at 390 px: no horizontal scroll, 12 copy buttons; `py_compile server_video.py` PASS; ruff on new Python PASS. DRAFT VO lengths: C1 V1–V7 1.80/4.46/0.86/4.82/3.38/3.42/2.74 s; C3 2.66/3.82/3.10 s + V7.
Commit: branch `feat/ad-video-5` (PR to `main`; contains #56 until it merges).

## S86 — Gifts phase A: vendor shops, approval, one test order per vendor (2026-11-19) [cloud worker, backend]
Done: `vendor_shops` (mandatory profile + optional logo; migration 0028); admin decision/suspend, audited + notified, approval needs a verified ID and grants the Vendor role (no self-assignment: `vendor_requires_approval`); catalogue only from approved shops; admin product reject with a reason; test checkout splits per vendor, vendor order list ("Mijoz", no customer identity) and status moves (cancel with a reason, stock restored), customer cancel before preparing; `/vendor/earnings` stays 503; DEMO vendor + 3 neutral DEMO gifts; push texts. Docs: `docs/gifts.md`.
Not done: phase B (web), phase C (mobile).
Next: phase B on `feat/gifts-web`.
Blockers: OPEN (owner, before real orders): how a shop contacts the recipient (in-app chat or a masked phone); real payments, payouts, delivery fee for gifts.
Evidence: SQLite 572 passed + 12 skipped, PostgreSQL 583 passed (`alembic check` clean, 0028 down/up + backfill checked by the verifier), demo 12, ruff + `export_openapi --check` PASS, web tsc + vitest 183. Verifier APPROVE (8 non-blocking notes; 1-3 fixed: an old Vendor role can be kept, erasure clears the customer's delivery notes, logo upload checks the account).
Commit: branch `feat/gifts-vendors` (PR to `main`).
## S85 — Ad video 5, Stage 1: research, 10 concepts, sample Google Flow pack (2026-11-19) [cloud worker, Videochi 2]
Done: `marketing/ad-video/research-2026-11.md` (assessment of reels 1–3, the Higgsfield ad, caption.md and the intro; Timeleft, Bumble BFF, Showaround, Withlocals, RentAFriend, 222/Pie/Meetup with links, verified vs interpretation; Meta/TikTok/Google ad-policy check; tool check), `concepts-2026-11.md` (10 concepts, ranked; mix 50/30/20 motion/AI/app; reusable kit; owner questions), `flow-pack-sample-reja.md` + `.html` (sample pack for the top concept, made by `flowpack_html.py`; phone copy also published as a private artifact).
Not done: Stage 2 (script, full pack, render, QC) waits for the CEO's concept approval. No rendering, no paid generation.
Next: CEO picks a concept; owner answers the open questions in `concepts-2026-11.md` (paid ads or organic, Flow plan, VO).
Blockers: none. Risk flagged: TikTok and Google ad policies prohibit "compensated companionship" (research §4); captions ON now overrides the 2026-10-23 "no subtitles" (CEO directive).
Evidence: HTML at 390 px: no horizontal scroll, 12 copy buttons (Playwright); `ruff check flowpack_html.py` PASS. The MP4s of reels 1–3 were not watched (not committed): the assessment is of their breakdowns.
Commit: branch `feat/ad-video-5-research` (PR to `main`).

## S84 — Photos: the Yondo logo while loading and when a photo fails (2026-11-19) [cloud worker, web + mobile]
Done (owner: "if a picture does not open or does not load fully, show the default Yondo logo"):
- One component per platform: web `ui/SafeImage.tsx` (+ `LogoMark`), mobile `src/safeImage.tsx` (uses `BrandMark`). The official symbol sits centred on a calm tile (paper by day, ink at night) while the photo loads, and stays for good on error: 404, network, decode, a 15 s timeout, or a signed URL that could not be obtained. No broken-image icon, no alt text spill; alt stays on the photo; the tile keeps the box size (no layout shift); the photo fades in (no fade under reduced motion).
- Used for companion photos (discovery list, card deck, profile + gallery) and own photos (Profil → Rasmlarim, companion studio) on web and mobile. No photo at all = initials, as before. The admin review photo keeps its error text for moderators.
- Tests: `SafeImage.test.tsx` (loaded / error → logo / timeout and no-URL → logo); web e2e blocks every image request and asserts the logo tile and no `<img>`.
Evidence: see the PR (web tsc/lint/vitest/build/e2e, styles.css guard; mobile tsc, smoke).
Commit: branch `feat/image-fallback-logo`, PR to `main`.
## S83 — 18+ age limit (2026-11-19) [cloud worker, auth full-stack]
Done: `users.date_of_birth` + `age_restricted_at`, `age_blocks` (migration 0027); registration takes a date of birth (required with `YONDO_AUTH_REQUIRE_DATE_OF_BIRTH=true`), under 18 = `age_restricted`: a new sign-up is erased and only a salted phone hash with a 30-day cooldown is kept (every new-account path checks it); older accounts give the date once (`PUT /auth/date-of-birth`), under 18 = locked (`age_restricted_at`, no date stored, no retry; support + deletion stay open) until an admin clears it (`POST /admin/users/{id}/age-restriction/clear`, audited). DOB private, the age follows it; ID approval needs `adult_confirmed`. Terms + Privacy 18+ clause (versions 2026-11-19-draft). Web + mobile: date field, one-time step, restricted screen; uz/ru/en. Docs: `docs/age-limit.md`, CLAUDE.md §7.
Not done: customers are not ID-checked (the date is a declaration; documented); mobile social login (phase 2).
Next: owner sets `YONDO_AUTH_REQUIRE_DATE_OF_BIRTH=true` in Render and enters his own date once; everyone re-accepts Terms/Privacy.
Evidence: SQLite 563 passed + 12 skipped, PostgreSQL 575 passed (`alembic check` clean, 0027 down/up), demo 11 passed, ruff + `export_openapi --check` PASS; web tsc/lint PASS, vitest 178/178, e2e 76/76; mobile tsc + `expo export` PASS. Verifier: REJECT (restricted accounts could not reach support/deletion with the gates on; a 500 on a repeated registration) → fixed with tests → APPROVE.
Commit: branch `feat/age-limit` (PR to `main`).
## S82 — Redesign phase 2, PR 2: Shockwave dock + compact App Bar (2026-11-19) [cloud worker, web + mobile]
Done (spec `docs/design/redesign-2026-11.md` §3.2/§4.1; stacked on #49 for the tokens):
- **Dock** web `ui/ShockwaveDock.tsx` (Web Animations API), mobile `src/dock.tsx` (Animated, native driver): pill = --c-primary (ink by day, paper at night) with on-primary label; on a tab change the pill shrinks into a carrot orb, flies, expands with a spring; on arrival a ripple, 8 particles, a small 3D tilt and an icon bounce. Route changes on tap. Reduced motion: the pill jumps, nothing travels.
- **App Bar** web `ui/AppBar.tsx`, mobile `AppBar`/`IconAction` in `src/ui.tsx`: 44 px back + one h1 title + icon actions. Replaces "← Orqaga"/"← Bronlar" on Bron tafsilotlari, Hamroh profili, Sozlamalar, Yordam, Bildirishnomalar (and Kirish on mobile). Booking service name is now h2 under the "Bron tafsilotlari" h1.
- **Names:** `account.title` "Hisobim" → "Profil" (ru "Профиль", en "Profile"), as the tab; gear on Profil opens Sozlamalar. New key `nav.back` (uz/ru/en).
- Tests: `ShockwaveDock.test.tsx` (dock + AppBar); web e2e and mobile smoke/walkthrough labels updated.
Not done: screens' content redesign (Kashf chips, Bron details, Settings split, aura switcher). Redesign paused after this PR (CEO: security, 18+ and the pilot first).
Evidence: web tsc/lint, vitest 162/162, build, e2e 74/74; mobile tsc, smoke 18/19 (only the known "Cards" flake, also on main). Screens: `docs/design/redesign-2026-11/phase2-pr2/`.
Commit: branch `feat/redesign-dock-appbar`, PR to `main` (after #49).
## S81 — "Cards" deck: the smoke flake explained and fixed (2026-11-19) [cloud worker]
Done (CEO: the deck "opens on You have seen every card" ~1 run in 3):
- Root cause (instrumented run): **not an app bug.** The deck opened on card 1 every time; it reached the end screen because the test pressed Next twice on a 2-card deck. The seed shows two companions (Madina, Jasur); the favourites step saves one. Under "Recommended" both tie on every stat, so the API breaks the tie by profile id: a random UUID per seed, so either may come first. When the already-saved card came second, the old step's unconditional first Next left no unsaved card.
- `apps/mobile/e2e/smoke.mjs` Cards step: asserts the deck opens on "1 of N"; saves the first unsaved card (skipping with Next) and checks Next once more when cards remain after it, so Next is covered in both orders.
- No app or API change: the profile-id tie-break is the intended stable order (pagination stays consistent within a database).
Evidence: mobile smoke 3 runs in a row on fresh DBs (orders logged), see the PR.
Commit: branch `fix/cards-deck-empty`, PR to `main`.
## S80 — UI redesign phase 1: spec + prototype (2026-11-18) [cloud worker, designer]
Done:
- Captured the current screens at 360 px from a local build of `main` (b8cccd4, with #45): web (real API + DEMO seed, both themes) and mobile (`expo export --platform web`); listed each screen's problems.
- `docs/design/redesign-2026-11.md`: screen-by-screen plan, navigation (App Bar, names, gear), the 4 component specs with reduced-motion variants (Shockwave dock, Aura role switcher, magnetic chips, 1.5 s hold-to-confirm with a two-step screen-reader path), design system mapped onto the existing tokens of `yondo`/`yondo-tun` (+ one red `--c-danger` for destructive only), layout rules, phase 2 task list mapped to files.
- `design-prototype/redesign/index.html`: one self-contained file (fonts inlined by `build.mjs`), all redesigned screens, both themes, the 4 components working. Frames in `docs/design/redesign-2026-11/`.
Not done: phase 2 (app code); device / screen-reader / low-end Android checks.
Evidence: prototype checks 23/23 PASS (Playwright, 360 px; 0 network requests, 0 page errors).
Commit: branch `design/ui-redesign-2026-11`, docs + prototype PR to `main`.
## S79 — Auth hardening: OTP limits and proxy trust (2026-11-19) [cloud worker, auth]
Done: a code dies after 3 wrong attempts (`otp_attempts_exceeded`, a new code is needed); per phone at most 5 codes per hour and 10 per day (`otp_hourly_limit`, `otp_daily_limit`; new table `otp_issues`, migration 0026); per-IP limit on `/auth/otp/request` and `/auth/telegram/link/start` (10/min, `rate_limited`). Client IP for every per-IP limit comes from `ClientIpMiddleware` (`YONDO_CLIENT_IP_MODE` peer/xff/header, headers only from `YONDO_TRUSTED_PROXY_CIDRS`); uvicorn proxy headers off (Dockerfile no longer trusts `*`); DigitalOcean compose = `xff`; admin `GET /admin/diagnostics/client-ip` to confirm Render live. Docs: `docs/client-ip.md`. Web: uz/ru/en messages; a dead code offers a resend.
Not done: Render mode (needs the live check, docs/client-ip.md); 18+ age limit = next PR (`feat/age-limit`); mobile social login.
Notes: a code killed by 3 wrong attempts can be replaced at once (no cooldown), still capped at 5/h and 10/day per phone. The demo harness's own sign-ins (seed, admin, top-up) are outside the per-phone limits (`auth_otp_limits_enabled=False` on its internal app); old `otp_issues` rows are pruned by `python -m yondo_api.jobs`.
Next: after deploy, an admin opens `/api/v1/admin/diagnostics/client-ip` on the demo (with and without a forged header) and sets `YONDO_CLIENT_IP_MODE` in Render. Until then all demo visitors share one IP bucket; the shared DEMO accounts also share the per-phone code limits (5/h).
Evidence: see the PR.
Commit: branch `feat/auth-hardening` (PR #52 to `main`).
## S78 — Sign in with Telegram (OIDC) and Google: backend + web (2026-11-18) [cloud worker, auth full-stack]
Done: migration 0025 (`external_identities`, `social_login_challenges`); `auth/oidc.py` (JWKS cache, RS256/ES256, iss/aud/exp); `auth/social.py`: Telegram via the official JS library (server nonce, ID token verified, nonce required + single-use), Telegram code flow + PKCE (kept for mobile), Google GIS ID token, phone-anchored sign-up (`/auth/social/complete` with a phone code), link/unlink in Settings, per-IP rate limit, 503 `provider_not_configured`. Registration step accepts social sessions. Web: round Telegram (`tg-auth-button`, icon) + Google (icon, circle) buttons on Login, Linked accounts in Settings, `/auth/callback/telegram`, uz/ru/en keys. Docs: `docs/login-telegram-google.md` (owner checklist), product-decisions §3, CLAUDE.md §7.
Not done: phase 2 (mobile, branch `feat/social-login-mobile`); live check with real accounts (keys not set).
Next: owner sets `YONDO_TELEGRAM_LOGIN_CLIENT_ID` + `YONDO_GOOGLE_CLIENT_IDS` in Render and BotFather Allowed URLs; the Google consent screen stays in Testing (owner as test user), "Publish app" later.
Blockers: BLOCKED until keys: live sign-in, whether Telegram echoes `nonce`.
Evidence: see the PR (pytest PostgreSQL, ruff, export_openapi --check, web typecheck/lint/vitest/build, e2e).
Commit: branch `feat/social-login` (PR to `main`).
## S77 — Redesign phase 2, PR 1: Hold-to-Confirm for account deletion (2026-11-18) [cloud worker, web + mobile]
Done (owner 2026-11-18: the 1.5 s hold replaces the blurred dialog; red only for destructive actions):
- web `ui/HoldToConfirm.tsx` + styles (`--c-danger` and the other new tokens of the redesign spec §5.2); mobile `src/hold.tsx` (native-driver fill) + `danger*` palette entries.
- Account deletion (web `pages/DeleteAccount.tsx`, mobile `screens/Settings.tsx`) uses it: consequences in a red danger zone, early release does nothing, Space/Enter hold, screen-reader two-step path, aria-live / AccessibilityInfo announcements. The "I understand" box and the dialog are gone.
- i18n `hold.*` (uz/ru/en). Tests: `HoldToConfirm.test.tsx` (5), `DeleteAccount.test.tsx` rewritten; web e2e and mobile smoke deletion steps rewritten.
- Mobile smoke "Cards: Save…" (CEO: fails on main) is flaky (~1 run in 3 here): the deck sometimes opens straight on "You have seen every card". Root cause NOT found yet; to be fixed with the Kashf/CardDeck redesign PR.
- **Fixed on main's CSS:** the #44 merge left `@media (prefers-reduced-motion)` (sound switch) unclosed, so every rule after it (likes, card feed, photo manager, push switch) applied only to reduced-motion users; the block is closed now (`styles.css` parses again: checked with postcss).
- Guard: `apps/web/src/styles.test.ts` parses styles.css strictly with postcss (Vite's own dependency) and fails on any syntax error or an @media swallowing another @media/theme block; it fails on main's file (1367:1 Unclosed block).
- Web e2e `axeScan` waits for finite entrance animations / mid-way inline opacity before scanning (the rausch/stone `.btn.sm` contrast 4.49/4.43 failures were measured mid-fade: #fefafb text).
- Mobile hold: `accessibilityActions` activate → two-step; completion announced.
Not done: cancel/block holds (PR with the booking-detail redesign), dock, App Bar, screens.
Commit: branch `feat/redesign-hold-confirm`, PR to `main`.
## S76 — CI: flaky push test and the PostgreSQL job hang (2026-11-18) [cloud worker]
Done: (1) VAPID key race: `load_vapid_keys` re-reads in a fresh session and retries (an insert lost to another worker or rolled back by another session on a shared connection no longer leaves `row = None`); exceptions returned by `gather` in delivery are logged. Repro on main: the flaky test passed 6/12. (2) PostgreSQL job hang reproduced locally (PG 16, exact CI commands, about 1 in 3 runs): a push task scheduled from `after_commit` during two concurrent webhook requests was finished, but its done callback had not removed it from the dispatcher's set, so `drain()` (`while tasks: gather`) spun for ever at app shutdown. `drain()` now drops finished tasks itself and shutdown waits at most 10 s. Why the callback did not run is not proven. (3) CI: `timeout-minutes` on the api/postgres/web/mobile jobs, pytest `faulthandler_timeout=120`. New deterministic tests: lost insert, concurrent first use, drain on a finished task.
Next: none.
Evidence: formerly flaky test 20/20 SQLite, 20/20 PostgreSQL (main: 6/12 SQLite); PG CI job's exact test list 20/20 (before: hung about 1 in 3); full SQLite 516 passed + 12 skipped, full PostgreSQL 528 passed; ruff PASS; verifier APPROVE.
Commit: branch `fix/ci-flaky-push` (PR to `main`).
## S73 — Push notifications: web (VAPID) + Android (FCM), with a permission request (2026-11-18) [cloud worker, backend + web + mobile]
Done (owner: "Push notifications don't work? Add them, with the permission request"):
- **API:** `push_devices` + `push_vapid_keys` (migration 0024, additive); `GET /push/config` (public), `PUT /push/devices`, `DELETE /push/devices/{id}`. An after-commit hook pushes every new in-app notification in the background (5 s timeouts, errors logged and swallowed, rollback = nothing sent). Lock-screen text has no personal data, in the user's `ui_locale`. Web Push (VAPID ES256 + RFC 8291, `cryptography` only, RFC test vector PASS); VAPID keys from env or generated once into the DB. FCM HTTP v1 via a service-account JSON from env. Invalid tokens disabled (404/410/UNREGISTERED). Endpoint allowlist (SSRF guard). Account deletion removes devices.
- **Web:** `public/sw.js`, Settings → "Push bildirişnomalar" switch (asks only on a tap), states: on / off / denied (how to re-enable) / unsupported / iPhone "Add to Home Screen" / not set up; sign-out unregisters; `manifest.webmanifest` added (iOS needs it).
- **Mobile:** `expo-notifications`; one-time card after sign-in (Yoqish / Keyinroq), same switch in Settings, denied → "open phone settings" (`Linking.openSettings`), channel "Yondo" with the #44 "tomchi-rin" sound (file renamed `yondo_notify.mp3`: Android resource names cannot contain "-"), tap opens the booking or the list, token refresh re-registers. `app.config.js` adds Firebase only if `google-services.json` exists; `mobile-apk.yml` writes it from the `GOOGLE_SERVICES_JSON` secret, else builds without push.
Not done: iOS app push (OUT OF SCOPE: paid Apple account + iOS build). Real delivery to a phone / browser push service: needs the owner's Firebase project and a device.
Next: owner does the Firebase steps (`docs/push-notifications.md`).
Blockers: none for code; Android push BLOCKED on the owner's Firebase secrets.
Evidence: API SQLite 513 passed / 12 skipped, PostgreSQL 16 525 passed (9 new tests); ruff, `export_openapi --check`, `alembic check` + downgrade/upgrade PASS; web typecheck, lint, vitest 141 (9 new), build, e2e 74/74 (1 new); mobile typecheck, `e2e/push.mjs` 5/5, smoke 18/18, `expo export` web + android, `expo prebuild` with and without google-services.json.
Commit: branch `feat/push-notifications`, PR to `main`.
## S72 — Notification sound rebuilt, variant A "tomchi-rin" (2026-11-18) [cloud worker]
Done (owner decision 2026-11-11; the first draft was lost before push):
- `tools/sounds/yondo_notify.py` (verbatim, deterministic) + README; only A as mp3 (128k, 39 KB): `apps/web/public/sounds/yondo-notify.mp3`, `apps/mobile/assets/sounds/yondo-notify.mp3`.
- Web: `lib/notifySound.ts` (1 per 5 s, no overlap, volume 0.7, refused play() swallowed, per-device switch default ON), `lib/useUnreadNotifications.ts` (poll 30 s, sound only on a rise, stops on 403, 0 signed out), carrot dot on Profil with sr-only `nav.unread`, Settings "Bildiriş ovozi" (role=switch, hint, test button). i18n uz/ru/en.
- Mobile: same hook and rules with `expo-audio` (`playsInSilentMode: false`: iOS respects the silent switch), Settings switch + test button, dot on the Profil tab.
Not done: no push (sound only while the app is open); Android has no silent-mode API for media, it follows the media volume; the dot and a real device sound are not covered by the smoke (no unread fixture).
Next: owner may listen on a real phone; push notifications later.
Evidence: see PR description (web vitest/typecheck/lint/build/e2e, mobile typecheck/smoke/export).
Commit: branch `feat/notify-sound`, PR to `main`.
## S71 — Photos, likes, filters and the card feed: web + mobile UI (2026-11-18) [cloud worker, web + mobile]
Done (server side was PR #34; `apps/api` unchanged):
- **Profil → Rasmlarim** (web `ui/MyPhotos.tsx`, mobile `screens/MyPhotos.tsx` with `expo-image-picker`, library only): up to 6 photos, type/size checked before sending (`apps/web/src/lib/photos.ts`, shared), errors by `code`, main photo + ← / → reorder with rollback, delete; customer privacy note, companions pointed to the studio.
- **"Yoqdi"**: public thumbs-up count on cards/profiles, separate from the heart; optimistic toggle + rollback; signed out = count only.
- **Kaşf**: filters sheet (category, min stars, sort; web also city/language/price), sort `default|rating|meetings|likes`, chips + "Hammasini tozalaş", "Hali baho yöq" when no reviews.
- **Kartoçkalar**: one card, "Saqlaş" + "Keyingisi" only (no dislike/match/swipe); web keyboard → / N / S; reduced motion = fade. `romantic` → "Maxsus kunlar".
- Fixed in passing: a fast second filter change could bring cleared filters back (URL updates now start from the live URL).
Not done: customer photos inside the companion's booking view; min-meetings / min-likes as *filters* (API has them as sorts only); real-device test of the picker.
Next: owner review of the screenshots (`apps/mobile/docs/photos-likes-cards/`).
Evidence: see the PR (web typecheck/lint/build, vitest, e2e on the real API; mobile typecheck, smoke, expo export web + android; verifier verdict).
Commit: branch `feat/photos-likes-cards-ui`, PR to `main`.
## S70 — No in-app Face ID; phone password autofill; sliding sessions (2026-11-16) [cloud worker]
Done:
- **Face ID lock removed** (owner: "Face ID kerak emas"; he does not want a lock on every app open). Gone: the offer, the locked start, the Settings toggle, `src/biometric.ts` and its web mock, `expo-local-authentication` with its config plugin and Face ID text, 9 `bio.*` keys per language, the smoke steps and the screenshots. The app clears the old flags at start, so nobody stays locked.
- **Autofill** (`apps/mobile/src/autofill.ts`): username, current password and new password hints (`textContentType`, `autoComplete`, `importantForAutofill`, iOS `passwordRules` 8–128) on the sign-in, setup, reset and change forms. The phone's own Keychain / Google Password Manager then offers the login with Face ID or a fingerprint. The web already had `autocomplete`.
- **Sliding sessions** (`auth/service.py`): a refresh moves `refresh_expires_at` to now + 30 days, never past `created_at` + 180 days (new setting `auth_session_max_age_seconds`). `auth_sessions.created_at` already exists and never changes, so no migration.
Not done: the native autofill prompt can only be confirmed on a device.
Evidence: API SQLite 504 passed / 12 skipped, PostgreSQL 16 516 passed; ruff, export_openapi --check PASS; web vitest 114, typecheck, lint; mobile typecheck, smoke 14/14, expo export web + android.
Commit: branch `feat/session-autofill`, PR to `main`.
## S69 — Demo ready for the mandatory password gate (2026-11-16) [cloud worker]
Done (owner: "parol majburiy, xozirdan bo'lsin"):
- `infra/deploy/demo/demo_app.py`: the served app follows `YONDO_AUTH_REQUIRE_PASSWORD_SETUP`. The seed, the admin-number refresh, `restrict_admins`, the seed marker and the availability top-up go through `build_app(..., internal=True)`: same database and photo store, gate off, never served. No core bypass; seeded accounts and the owner's admin number get no password.
- The startup line prints `PASSWORD_GATE=on|off`.
- Test `test_password_gate_on_the_harness_…` (gate ON): seed completes; top-up runs; a visitor's code sign-in gets `password_setup_required` on /auth/me and 403 on a gated endpoint; after `POST /auth/registration` 200; nobody seeded has a password.
- Docs: configuration.md, login-password.md, CLAUDE.md §7.
Next: the owner sets `YONDO_AUTH_REQUIRE_PASSWORD_SETUP=true` in Render after the merge; the first sign-in with his admin number then asks him to set his own username + password.
Evidence: demo tests 10/10; real start with the gate on: `PASSWORD_GATE=on`, SEED_DONE, discovery lists Madina + Jasur; web e2e (gate off) 69/69.
Commit: branch `feat/demo-password-gate`, PR to `main`.
## S68 — Username + password screens on web and mobile; Face ID / fingerprint on mobile (2026-11-15) [cloud worker, mobile + web]
Done (owner 2026-11-15, CEO brief; API from PR #40):
- Kirish = username or phone + password first; "Telegram orqali kod bilan kiriş" second (sign-up path); "Parolni unutdingizmi?" = phone → code (bot flow reused) → new password. Errors by `code` (invalid_credentials, password_login_blocked with the 15-minute wait, rate_limited).
- Setup gate after a code sign-in (`password_setup_required`): username with live, debounced availability; rules shown; password + repeat. `reauth_required` → sign out → code sign-in with an explanation. Help and the documents stay open. The server gate stays OFF.
- Settings → Hisob: "Parolni almaştiriş" (current + new; other devices are signed out); "Login: …" shown only to the owner.
- Mobile: the same screens + Face ID / fingerprint (`expo-local-authentication`): offered once after a sign-in, then the app asks the OS before it opens a saved session; opt-out in Settings; hidden without enrolled biometrics. No server change.
- Fixes found on the way: a 401 `invalid_credentials` (wrong current password) no longer signs the user out (web + mobile clients); the mobile web build lost its language on reload (`applySavedLang` before the stored tag).
- i18n: 61 keys (uz 2026 / ru / en). Shared rules `apps/web/src/lib/credentials.ts` (mobile imports them).
Not done / honest limits:
- Biometrics were tested only with a mock on the web build. The real Face ID / fingerprint prompt, iOS NSFaceIDUsageDescription and Android BiometricPrompt need a device test.
- Tokens stay in SecureStore without `requireAuthentication`: on Android every write would prompt, and refresh tokens rotate. The gate is the OS check before the stored session is loaded.
Next: device test of biometrics on the APK; the owner decides when to turn on `YONDO_AUTH_REQUIRE_PASSWORD_SETUP`.
Evidence: web vitest 114/114, web e2e 69/69 on the real API, mobile smoke 16/16, typechecks, lint, build, expo export; screenshots `apps/mobile/docs/password/`.
Commit: branch `feat/password-screens`, PR to `main`.
## S67 — Username + password login, backend (2026-11-15) [cloud chat, backend worker]
Done: product-decisions §3/§6 plus the owner's username addition (CLAUDE.md §7, `docs/login-password.md`).
- New endpoints: `POST /auth/registration` (username + password, needs a code session ≤ 15 min), `POST /auth/password/login` (username or phone), `PUT /auth/password` (signs out the other sessions), `POST /auth/password/reset` (code; signs out all), `GET /auth/username/available`. `/auth/me` gains `username`, `has_password`, `password_setup_required`.
- Rules: scrypt with stored parameters; 5 failures lock that account for 15 min (unknown logins are locked the same way); 20/min per IP; one generic 401; the username is private. Optional setup gate `YONDO_AUTH_REQUIRE_PASSWORD_SETUP`, off.
- Account erasure frees the username. Migration 0023 (additive).
Not done: web/mobile screens (separate task). Turn the gate on after they ship.
Verifier notes (non-blocking):
- per-IP limit and trusted proxy IPs (deploy);
- `login:<hash>` guard rows are never cleaned up;
- registration can replace a password set by a reset without signing out other sessions;
- the "rehash on next login" docstring is not implemented;
- usernames from the availability query reach access logs.
Next: frontend worker builds the registration/sign-in/reset screens from `apps/web/src/api/schema.d.ts`.
Blockers: none.
Evidence: pytest SQLite 501 passed + 12 skipped; PG16 513 passed (username race included); fresh PG16 `alembic check` clean, 0023 down/up OK; ruff and `export_openapi --check` PASS; demo tests 9 passed; web typecheck PASS; verifier (Opus) APPROVE on 0d18b0f.
Commit: branch `feat/password-username-login`, PR to `main`.
## S66 — Header shake root cause, logo-only header, language on Kirish, equal sign-out/delete + delete dialog (2026-11-15) [cloud worker, mobile + web]
Done (owner, 2026-11-15, on PR #35): **web header shake** — root cause: `.topbar` is sticky (in the flow) and `.topbar.scrolled` (scrollY > 16) shrank its padding/margin by 16 px; content moved, scroll anchoring pulled scrollY back under 16, the class flipped back, etc. (measured at 360 px with the scroll resting at 20 px: 39 class flips in 120 frames, scrollY 11–24). Fix: the scrolled state changes the shadow only. After: 0 flips, steady scrollY (/login, /help). Mobile header is outside the ScrollView (steady, measured). Header on web + mobile = logo (+ nav) only: SOS stays on Help and confirmed/active bookings (S25), language moved to Kirish (compact UZ | RU | EN) and Settings. "Hisobni o'chirish" now looks exactly like "Chiqish" (side by side, no red block); it opens a modal over a blurred backdrop ("Hisobni o'chirmoqchimisiz?", the existing 30-day text, the "I understand" box, "Ha, o'chirish" / "Yo'q"; Esc closes, focus returns, reduced motion = fade only). Mobile: same, `ConfirmDialog` with expo-blur. i18n: `account.delete.ask|yes|no` (uz 2026/ru/en). Merged origin/main (#36–#39), no conflicts.
Not done: nothing in scope.
Next: CEO merges PR #35 (owner allowed it with these fixes).
Evidence: see the PR #35 body (web vitest/e2e with header + dialog checks, mobile smoke, before/after screenshots at 360 px).
Commit: branch `feat/profile-settings-split`.

## S65 — Login codes through the free Yondo Telegram bot (2026-11-14) [cloud chat, backend worker]
Done: owner decision (CLAUDE.md §7, `docs/login-telegram-bot.md`). `YONDO_OTP_PROVIDER=telegram_bot`: `TelegramBotOtpProvider` (Bot API sendMessage, 5 s timeout, bot blocked / chat not found = `telegram_bot_unreachable`). Link flow `/auth/telegram/link/{config,start,status,complete}`: a single-use challenge (hash only, 10 min) and a poll token returned once; `/complete` takes the shared secret `YONDO_BOT_SHARED_SECRET` (constant-time compare; unset or under 32 characters = 503), matches the VPS bot contract (`linked` / `already_linked`) and only accepts private chats. One Telegram account per phone. The code goes out through the existing `issue_otp`; a failed send stores nothing. Account erasure removes the link. httpx/httpcore loggers are pinned at WARNING because the Bot API URL contains the token. Web login: bot deep link, polling, code step, resend or new link (uz/ru/en). Paid Gateway unchanged and off; no paid fallback; WhatsApp is out of scope (one doc line each). Migration 0022, chained onto 0021.
Not done: live bot ↔ backend end-to-end test (needs the owner's VPS bot configured with the same secret). Verifier notes, non-blocking: `already_linked` / `telegram_link_required` reveal whether a phone is linked (CEO-requested); the per-phone start limit (5 per 10 min) can be used to delay someone's login; old challenge rows are never cleaned up.
Next: owner creates the bot (BotFather), sets the backend env and the VPS `.env`, then tests with his own number.
Blockers: owner's bot token and VPS configuration.
Evidence: pytest SQLite 490 passed + 11 skipped; PG16 501 passed; fresh PG16 `alembic upgrade head` + `alembic check` clean (single head 0022); ruff and `export_openapi --check` PASS; web typecheck, lint, vitest 91/91, build PASS; e2e 61/61 (on fbbefe8); verifier APPROVE on fbbefe8 and on the 9ae9113 delta.
Commit: branch `feat/telegram-bot-otp`, PR to `main`.

## S64 — Profil = the person, Sozlamalar = app + account; native Notifications and Help (2026-11-14) [cloud worker, mobile + web]
Done (owner decisions 2026-11-14, was stacked on PR #33, now merged): Profil (web `/account`, mobile tab) shows only the person: avatar, name + "about" (a companion's public profile; a customer's phone stands in), personal data with **Tahrirlash**; no "registered on" date; Bronlar/Sevimlilar not repeated. Sozlamalar (web `/settings`, mobile screen from Profil/Kirish): language, alphabet, theme, Bildirishnomalar (unread badge), Hisob (roles, companion studio, sign out), account deletion, Yordam, documents. Mobile: native Notifications (list, open booking, read, read-all) and Help & safety (112, SOS, reports via booking, my reports, trusted contacts add/remove, FAQ, support requests) and native account deletion. Role links (`/favorites`, companion profile) point to `/settings`. No apps/api change, no new i18n keys.
Not done: sound setting (no sound feature exists: NOT IMPLEMENTED, nothing invented); beta feedback form only on the web; photo upload/likes/filters/feed (backend worker's PR first, owner's order).
Next: owner reviews and merges PR #35.
Evidence: mobile typecheck PASS, expo export web + android PASS, mobile smoke e2e 13/13; web typecheck, lint PASS, vitest 54/54, build PASS, web e2e: see the PR.
Commit: branch `feat/profile-settings-split`.

## S63 — Mobile app = the web app's navigation and Yondo look (2026-11-14) [cloud worker, mobile + designer]
Done: `apps/mobile` dock = the web's (signed in Kashf · Sevimlilar · Bronlar · Profil, signed out Kashf · Kirish; same icons/order/`nav.*` labels); Settings is no longer a tab (opens from Profil and from Kirish). Profil hub = the web `/account` menu in order (Bronlar, Bildirishnomalar*, Sevimlilar, Hamroh studiyasi*, Yordam*, Sozlamalar; personal data; roles; sign out; account deletion*, Terms*, Privacy*; *=labelled "Veb-ilovada ochiladi", opens the web page). New Sevimlilar screen + heart (same favourites API). Launcher icon rebuilt from the official symbol inside the adaptive-icon safe zone (+ monochrome, legacy icon). Safe areas (`react-native-safe-area-context`), Space Grotesk/Manrope (OFL), glass cards, pill dock, logo top bar with SOS + UZ|RU|EN, photos from the API, reduce-motion-aware motion. i18n: `mobile.opensInWeb`, `mobile.documents`, `mobile.webOnly` reworded (uz 2026 / ru / en). No apps/api change.
Not done: web default theme PR (dropped from this task by the CEO). Native notifications/studio/help/account deletion (web rows for now).
Next: owner reviews PR + the APK from its "Android APK (preview)" run; merge is his.
Evidence: mobile typecheck PASS, `expo export` web + android PASS, mobile smoke e2e 12/12 (real API, SQLite; booking slot now derived from the seed window, the fixed 18:30 slot collided with the seed booking at some hours). Web typecheck/lint PASS, vitest 54/54, build PASS. Screens: `apps/mobile/docs/parity/`.
Commit: branch `fix/mobile-brand-parity`.
## S62 — App-opening animation in apps/web + Higgsfield ad (2026-11-13/14) [cloud chat, VIDEOCHI]
Done: opening animation by the owner's rules of 2026-11-13 (CLAUDE.md §7: no deliberate waiting, no skip button). It is part of `apps/web/index.html` (markup, CSS, a script that picks the mode before the first paint, a watchdog), so it shows while the app's code loads; `src/ui/Intro.tsx` takes over and lets it leave when the home page's first list request has settled (`introReady()` in `pages/Discovery.tsx`, also the consent gate and any other route). First visit = full piece then a slow pulse while loading; later visits = finished mark + pulse; reduced motion = one still frame once; deep links = nothing; 6 s cap; tap/Escape dismiss. If the app's code never arrives, index.html itself shows "no connection" + retry (texts injected from i18n by `vite.config.ts`, `src/i18n/introText.ts`; alphabet helpers moved to the pure `src/i18n/alphabet.ts`). `src/lib/firstRun.ts` = versioned device flag; kill switch `yondo.intro.off` (e2e sets it everywhere else). Higgsfield ad (UZ + RU, 23 s) delivered to the owner in chat; its scripts are not in the repo yet.
Not done: Expo/mobile version; a Settings switch "show again / never"; sound (owner: optional); the ad's scripts as `marketing/ad-video/reel4/` (small follow-up PR).
Blockers: none. (Higgsfield: the connector cannot generate; the owner generates, see CLAUDE.md §7.)
Next: owner looks at the preview video; owner chose the official symbol (2026-11-14, already used here); age-limit decision pending (Next steps 00h).
Evidence: typecheck PASS, eslint PASS, vitest 85/85 PASS (31 new), `npm run build` PASS, e2e 67/67 PASS on the real API (SQLite): axe on the overlay in `yondo` (390 px) and `yondo-tun` (1280 px) and on the no-connection message in both, landing offset <= 1 px, quick start (no jump when the exit starts), 6 s cap, short/reduced/deep-link/off. Measured on the local build (headless, 390x844, 3 runs): overlay on screen 20–40 ms after navigation (4x CPU: 50–140 ms); first visit gone after 1.35 s (4x: 1.38 s), later visits 0.65 s (4x: 1.05–1.15 s). Under 4x CPU the app's own start-up shows 2–3 long tasks (280–380 ms in total) while the overlay is up and main-thread frame rate drops to 17–20 fps (25–27 unthrottled in this software renderer). Size vs main: JS +3.3 kB raw / +1.3 kB gzip, CSS 0, index.html +14.7 kB raw / +4.5 kB gzip. Not tested: real phones, Safari/Firefox, a real slow network. Verifier: first review REJECT (the mark jumped sideways on an early exit; the overlay could stay for ever if the shell unmounted before the exit); both fixed with tests. The re-review was still running (it had been cut off twice by the agents' usage limit) when the owner approved the commit himself in chat on 2026-11-14 ("APPROVE"); its verdict is reported in the PR.
Commit: branch `feat/opening-animation` (PR to `main`).
## S61 — Photos for every user, public likes, discovery sort, card fields (2026-11-14) [cloud chat, backend worker]
Done: owner decisions A–E (`docs/product-decisions.md` §8, CLAUDE.md §7). New `user_photos` table + `/user-photos` routes (me CRUD/order/download; `/bookings/{booking_id}` list + download for the booking's companion or customer; admin list/download/remove, audited). Max 6 visible photos per user, companions included. `companion_likes` + `PUT/DELETE /discovery/companions/{id}/like` (idempotent, own profile 409). Cards: `like_count`, `meeting_count`, `liked_by_me` (null when anonymous). `sort=default|rating|meetings|likes` (ties by profile id), `rating_min` now a float. Stars come only from reviews of completed bookings of that profile about its owner. Account erasure removes user photos and likes. Migration 0021 (additive).
Not done: web/mobile UI (card feed, likes, customer photos) is for the frontend worker. Verifier notes, non-blocking: a suspended customer's photos stay visible to the companion of the booking; likes do not check blocks; deleted photos count toward the retained cap (20).
Next: frontend worker builds the card feed and the photo/like UI from the regenerated `apps/web/src/api/schema.d.ts`.
Blockers: none.
Evidence: pytest SQLite 475 passed + 10 skipped; PG 16 485 passed; ruff PASS; `export_openapi --check` PASS; fresh PG16 `alembic upgrade head` + `alembic check` "No new upgrade operations detected", downgrade/upgrade of 0021 OK; web typecheck PASS; verifier APPROVE (ba563e4).
Commit: branch `feat/photos-likes-filters`, PR to `main`.

## S60 — PR #29 CI fix: assistant GIN indexes declared in the model (2026-11-13) [cloud chat, backend worker]
Done: `ix_assistant_sections_trgm` (gin, gin_trgm_ops) and `ix_assistant_sections_fts` (gin on `to_tsvector('simple', search_text)`) declared in `AssistantSection.__table_args__` with `.ddl_if(dialect='postgresql')` (same pattern as the booking exclusion constraints); SQLite create_all unaffected. No behaviour, threshold or scorer change. Merged origin/main (WORKLOG conflict: both S59 entries kept).
Not done: nothing.
Next: CEO review of PR #29; phase D.
Blockers: none.
Evidence: fresh PG 16: `alembic upgrade head` + `alembic check` = "No new upgrade operations detected" (dropping the two indexes makes check fail, so they are really compared); pytest SQLite 468 passed + 10 skipped, PostgreSQL 16 478 passed; ruff PASS; `export_openapi.py --check` PASS.
Commit: see PR #29 (feat/ai-retrieval).
## S59 — Russian cuts of reels 1–3 + universal caption (2026-11-12) [cloud chat, VIDEOCHI]
Done: RU on-screen copy for the three reels (`RU` table per template, `?lang=ru` / `REEL_LANG=ru`, auto-fit for long lines, Cyrillic font for reel 2's big words); RU app captures via the app's own RU locale (`capture_list.mjs` got an `APP_LANG=ru` mode); `marketing/social/caption.md` (one caption + hashtags, UZ and RU). Three RU mp4s rendered and sent to the owner (not committed).
Not done: Higgsfield ad (owner asked for it; the connector is not attached to the session, see Blockers); owner's request to use six real people's photos as profile pictures was declined (no consent, two are minors): illustrated portraits stay.
Blockers: BLOCKED (Higgsfield) until the owner adds the connector at claude.ai/customize/connectors.
Next: Higgsfield ad when connected; then the CEO's app-opening animation brief.
Evidence: RU stills checked (all lines fit, app fully in Russian, no Verified badge, no DEMO); same audio mixes as the UZ cuts (−13.8/−13.9 LUFS).
## S59 — AI assistant Phase C: indexer + retrieval-only answers (2026-11-11) [cloud chat, backend worker]
Done: 9 Help FAQ knowledge docs `approved` (CEO, owner-delegated). Migration 0020 `assistant_sections` (one row per approved doc and language, content hash; PG: pg_trgm + trigram/FTS indexes). `python -m yondo_api.assistant.index` (approved only, rewrites changed rows, removes unapproved, refuses on validator errors; root `YONDO_ASSISTANT_KB_ROOT`). `assistant/retrieval.py::answer(question, language, mode)` returns the best section verbatim with its source, else not found below `YONDO_ASSISTANT_MIN_SCORE` = 0.55 (correct matches ≥ 0.59, unrelated/injection ≤ 0.12, closest wrong top 0.50). PG narrows candidates with FTS + pg_trgm; the final score is a shared Python scorer, so SQLite and PG answer identically. Public mode = public + shared only. No endpoint, no question storage, no UI.
Not done: HTTP endpoint, cache, storage, UI (phases D/F/H). Verifier quality notes for phase G: "Bron qanday qilinadi?" → faq.cancel (wrong); "Buyurtmani qanday bekor qilaman?" (0.33) and "is my data safe" (0.50) not found. The Docker image does not copy `knowledge/` yet (set `YONDO_ASSISTANT_KB_ROOT` when it does).
Next: phase D (modes + endpoint), phase G eval set.
Blockers: none.
Evidence: pytest SQLite 468 passed + 10 skipped, PostgreSQL 16 478 passed + 0 skipped (new tests 37); design-prototype backend 50; ruff PASS; `export_openapi.py --check` PASS; single alembic head 0020. Verifier APPROVE.
Commit: see PR (feat/ai-retrieval).
## S58 — Help FAQ payment answer: commission from the companion side (2026-11-11) [cloud chat, worker]
Done: `help.faq.pay.a` in `apps/web/src/i18n/{uz,ru,en}.ts` and `knowledge/public/faq/pay.md` (version 2, still `review`): the customer pays only the service price, the Yondo commission comes out of the companion share, an admin reviews refunds by hand. No sentence about real money (it would turn false once manual card payments are enabled). No percentage shown (not decided for customer display).
Not done: nothing; the server rule is PR #27, already on main.
Next: CEO approves the KB doc after review.
Blockers: none.
Evidence: KB tests 27/27, `kb --check` 9 valid; web typecheck, lint PASS, vitest 54/54. Verifier APPROVE.
Commit: see PR (docs/faq-pay-commission).
## S57 — Platform commission deducted from the companion's side (2026-11-11) [cloud chat, backend worker]
Done: owner rule (`docs/product-decisions.md`): customer pays the subtotal (`payments.amount_minor = subtotal_minor`, no fee on top); `platform_fee_minor` still records the commission. `companion_payouts` + `gross_minor`, `commission_minor`, `deductions_minor` (0: not defined) with net = gross − commission − deductions in `amount_minor` (check constraint). Migration 0019 additive, backfills old rows (gross = amount). Old fee-on-top payments are not deducted again (`payments/service.py::companion_commission`). Rate still `YONDO_PLATFORM_FEE_BPS`, unset = 503. OpenAPI field descriptions + `schema.d.ts` regenerated; web/mobile show `amount_minor` only (no UI change).
Also: after #26 merged, the doctor's fee message and `docs/configuration.md` now describe the companion-side deduction.
Not done: no API endpoint shows the payout breakdown yet; FAQ `help.faq.pay.a` is updated in a separate PR (docs/faq-pay-commission).
Next: companion finances view (gross / deductions / commission / net).
Blockers: none.
Evidence: pytest (after merging main 26fcc95) SQLite 431 passed + 10 skipped, PostgreSQL 16 441 passed + 0 skipped; migration up/down/up on PG + backfill checked; design-prototype backend 50 passed; demo harness 8; web typecheck, lint, build PASS, vitest 54/54; ruff PASS; `export_openapi.py --check` PASS. Verifier APPROVE.
Commit: see PR (fix/commission-companion-side).
## S56 — Configuration doctor + setup guide (2026-11-11) [cloud chat, backend worker]
Done: `python -m yondo_api.doctor [--strict] [--env-file]` (`apps/api/src/yondo_api/doctor.py`): every integration as ok / missing / invalid / disabled; format checks only, no network calls; secrets as "set (N chars)", cards as last 4, URLs as scheme+host; also runs the API's own settings validation. `docs/configuration.md`: every env var, verified safe fallbacks, owner-only tasks. `.env.example`: manual-payment placeholders added. Tests `apps/api/tests/test_doctor.py` (10, incl. secret-absence asserts and malformed JSON).
Finding: owner decision = 5% fee deducted from the companion side, but the code adds the fee to the customer total; keep `YONDO_PLATFORM_FEE_BPS` unset until that is built (the doctor warns). No integration without a safe fallback found (DB/Redis/pepper are required by design).
Next: build the companion-side fee deduction; owner tasks in `docs/configuration.md`.
Blockers: none.
Evidence: pytest 391 passed + 9 skipped (SQLite, after merging main), doctor tests 10/10, ruff PASS, `export_openapi.py --check` PASS (unchanged).
Commit: see PR (feat/config-doctor).
## S55 — Open PRs merged into main; branch audit (2026-11-10/11) [cloud chat, yondo-43]
Done:
- Owner's instruction (yondo-43, 2026-11-06): merge the PRs if all is well, check every branch, add or remove.
- Merged into `main` in order: #10, #11, #12, #13, #16, #14, #15, #17, #18, #21 (product decisions), #19. Merge commits only, no force-push.
  - Conflicts were resolved in one merge commit per PR branch; an independent verifier APPROVED them (remerge-diff, scope, secrets).
  - Before merging: SQLite 381 passed / 9 skipped, PostgreSQL 390 passed, alembic head 0018 + check, web typecheck/lint/vitest 54/build, mobile tsc. CI green on every PR.
- Second chain, in order: #23, #20, #22, #24, then this PR.
  - Every PR adds a WORKLOG entry at the top, so yondo-43 resolved them in one chain: one merge commit per branch, fast-forward pushes.
  - Video entries renumbered S52–S54; `marketing/ad-video/README.md` lists all three reels.
- This PR adds two small unmerged branches:
  - `codex/payment-webhook-concurrency-audit` 8044aa0: a PostgreSQL test for concurrent duplicate webhooks, now also in CI.
  - `codex/phase6-postgres-validation-2026-10-17` ef9d05c: a validation record.
- CLAUDE.md: ona now holds the owner's permission (old line marked superseded).
Not done (BLOCKED):
- Deleting branches and pushing archive tags: the session's git proxy refuses both (HTTP 403). The owner deletes them on GitHub.
- Fully merged, safe to delete: `abdulloh042006-debug-development-infrastructure` 000fa41, `codex/manual-gifts-click-test` 27fdb07, `codex/mvp-safety-reconciliation` 1920505, `codex/notification-integration` 5fe6c18, `codex/phases-16-20` 70dc7aa, `codex/phases-7-10` 527dc0c, `docs/password-login-plan` 3f8c9a5, `docs/product-decisions` 852da87, `feat/admin-bootstrap` 5fba15a, `feat/agent-company` bcaae43, `feat/manual-payments` 5849c45, `fix/login-contrast-yondo-tun` b0e88c5, `port/gifts-vendor` 6733a0d, `port/identity-verification` c688854, `port/mobile-app` d1d3c39, `docs/ai-assistant-phase-a` c89fe97.
- Also safe to delete once this chain is merged: `feat/ai-kb-schema`, `feat/ad-video-1`, `feat/ad-video-2`, `feat/ad-video-3`, and the two cherry-picked branches above.
- Keep: `main`, `design/prototype` (Render deploys it), `ccr-098c28d7-jr8exe` (yondo-43).
Next:
- Unmerged work to port in small PRs (do not delete these branches):
  - `codex/scheduled-meeting-reminders` fee34c9: 24h/1h reminder worker; its migration must be renumbered after 0018.
  - `ccr-15294129-n60ucy` b09c04b: S39, unverified, 223 files. Opening animation, warm skin, onboarding, cancellation tracking and abuse guards, companion stories.
Evidence: test_payments.py on PostgreSQL 8 passed; the CI PostgreSQL list 7 passed; SQLite 381 passed / 10 skipped; ruff and openapi check PASS (verifier APPROVE on the cherry-picks).

## S54 — Reel 3 «Birinchi qadam» (2026-11-11) [cloud chat, VIDEOCHI]
Done: 34 s 9:16 cinematic reel from owner script 3 (point of light → one step → roads to cafe/park/street/square, 3D "1 + 1 = YANGI TAJRIBA", friendly meeting, 180° orbit to real `apps/web` screens, walk from behind, logo on ink); breakdown `marketing/ad-video/scripts/03-birinchi-qadam.md`, sources `marketing/ad-video/reel3/`.
Not done: VO (same blocker as reel 2). Media not committed; mp4 sent to the owner.
Evidence: audio-ears: −13.8 LUFS, TP −2.4 dBTP, 0 clipped, key hits within ±2 frames.
Branch: `feat/ad-video-3` (PR to main; uses reel 1 captures from PR #20).
## S53 — Reel 2 «Bir harakat — bir nechta imkoniyat» (2026-11-10) [cloud chat, VIDEOCHI]
Done: 30 s 9:16 reel from owner script 2 (stitch/match-cut chain, kinetic words SUHBAT/SAYR/SHAHAR→KASHF, real `apps/web` screens, objects assemble the logo); breakdown `marketing/ad-video/scripts/02-bir-harakat.md`, sources `marketing/ad-video/reel2/`.
Not done: VO — edge-tts blocked (WebSocket not passed by the sandbox proxy), other free TTS needs torch; kinetic type carries the lines. Media not committed; mp4 sent to the owner.
Evidence: audio-ears on the final mp4: −13.9 LUFS, TP −2.5 dBTP, 0 clipped, hits within ±2 frames of most cuts.
Branch: `feat/ad-video-2` (PR to main; depends on PR #20 for `reel1/capture_list.mjs`).
## S52 — Reel 1 «Shaharda yolg‘iz emassan» (2026-11-10) [cloud chat, VIDEOCHI]
Done: 34 s 9:16 reel from owner script 1 (language practice → exploring the city): deterministic HTML render + real `apps/web` screens (yondo theme) + original synthesized music/SFX; breakdown `marketing/ad-video/scripts/01-shaharda-yolgiz-emassan.md`, sources `marketing/ad-video/reel1/`.
Not done: VO (no voice actor; kinetic type carries the lines). Video/audio not committed (README rule); mp4 sent to the owner in chat.
Next: script 2 from session yondo-43.
Evidence: audio-ears on the final mp4: −13.8 LUFS, TP −1.8 dBTP, 0 clipped, hits within ±2 frames of the cuts.
Branch: `feat/ad-video-1` (PR to main).
## S51 — AI assistant Phase B: knowledge-base schema (2026-11-10) [cloud chat, backend worker]
Done: `knowledge/{public,internal,shared}/` + README (TOML front-matter: id, title, audience, languages, category, status, version, source, updated_at); validator `apps/api/src/yondo_api/assistant/kb.py` (`python -m yondo_api.assistant.kb --check`; only `approved` is indexable; audience must equal folder; one `## uz|ru|en` section per language); seed = 9 Help FAQ docs in `knowledge/public/faq/` verbatim from `apps/web/src/i18n` (status `review`); tests `apps/api/tests/test_assistant_kb.py` (27, incl. verbatim check vs i18n).
Not done: retrieval, provider, endpoints (phases C–F). config.py/main.py/jobs.py untouched.
Next: CEO approves the FAQ docs (status → approved) after a verifier review; phase C. Note: `DEFAULT_ROOT` assumes a repo checkout (editable install, as in CI); the Docker image needs `--root` or a setting in phase C.
Blockers: none.
Evidence: pytest 363 passed + 9 skipped (SQLite; PostgreSQL not run, no DB change), new tests 27/27, `kb --check` 9 valid / 0 errors / indexable 0, ruff PASS, `export_openapi.py --check` PASS (unchanged).
Commit: see PR (feat/ai-kb-schema).
## S50 — AI assistant Phase A audit + owner/CEO decisions (2026-11-10/11) [cloud chat, researcher worker]
Done: `docs/ai-assistant/phase-a-audit.md`: reusable backend parts (Admin gate, Redis, settings, errors, i18n), knowledge-source inventory with audience/status, data-safety never-send list + enforcement, injection risks, FTS-vs-pgvector (taklif: Postgres FTS + pg_trgm), bymuslim contract-test plan (endpoint NOT called), risks, owner questions Q1–Q8, phase B–H plan.
Not done: no code; provider unverified.
Decisions (§9): no external AI provider in v1 (retrieval-only, verbatim answers with source); retention = until account deletion, anonymous 90 days without identifiers; anonymous access yes; no developer role; CEO approves KB docs.
Next: phase B (PR #23), then phase C.
Blockers: none.
Evidence: docs only; independent verifier review before push (see PR).
Commit: see PR (docs/ai-assistant-phase-a).
## S49 — Owner's approved product decisions recorded (2026-11-06) [cloud chat]
Done:
- `docs/product-decisions.md` is now the source of truth.
- TZ.md §26/§27/§42 amended (§42: PR #18 Q6).
- CLAUDE.md §7 line added; it reverses "no passwords" and replaces "one payment per booking" with retries.
- Owner's own words in session yondo-43 (2026-11-06 06:0x UTC): "Ceo ga topshiraman xammasi yaxshi bolsa PR larni birlashtir va mainga ham otkazsin va xamma breachlarni tekshirsin pull recuestlarham qolib ketmasin nimaga turibdi nima bor xammasini xal qilib qoshsa qoshsin bolmasam yoq qilsin". The CEO would not act on a relayed message, so yondo-43 carries out the merges.
Next (backlog for the CEO; one task, one branch, verifier first):
1. Fee model and retry:
   - **move the 5% from the customer total to a deduction from the payout** (today `amount = price + fee` and payout = subtotal);
   - drop `uq_payment_single_booking` in favour of one open or succeeded attempt per booking;
   - checkout breakdown;
   - companion Gross / Deductions (0 until defined) / Commission / Net;
   - the demo uses the simulator.
2. Mandatory password (scrypt) + Telegram-bot OTP. The bot cannot message a person by phone, so it works by deep link + contact share. Password reset, lockout, IP limit and session revocation.
3. Google sign-in and Telegram Login. Built behind config with test doubles; real client IDs and bot tokens are the owner's keys.
4. Vendor approval + mandatory shop profile.
5. Refund review + settlement records (idempotent, audited, none for cancelled / disputed / refunded).
6. Mobile Companion and Vendor modes.
Blockers: keys for Google OAuth, the Telegram bot and Telegram Login (BotFather /setdomain) are the owner's step; the code is built and tested with test doubles until then.
Evidence: docs only.

## S48 (docs) — Password-login design plan (2026-11-05) [cloud chat, designer worker]
Done: `docs/auth-password-login.md`: TZ.md amendment text (TZ.md not edited), flows, API, migration, scrypt hashing (stdlib, no new dependency), per-phone and per-IP limits, web UI + i18n drafts (uz/ru/en), test plan, 7 owner questions (each with a *taklif*). Facts cite the code (`auth/service.py`, `auth/router.py`, `auth/providers.py`, `models/*`, `account/deletion.py`).
Not done: no code. Waits for the owner's answers to Q1–Q7.
Next: the owner answers §8, then backend (migration 0018, endpoints, tests), then web.
Evidence: docs only; facts checked against the code by the verifier.
## S47 — Fixed the `yondo-tun` axe contrast flake on /login (2026-11-05) [cloud chat, designer worker]
Done: root cause = a theme change was not atomic. Switching from a light theme to `yondo-tun` snapped the page ground to ink while `.lang-opt` (color/background 0.2 s) and `.btn` (background 0.2 s; its color snaps) still faded from the old values: dark-on-dark for one transition (`button.lang-opt[lang=ru|en]` #241c16 on #111111 = 1.12:1; `.btn` #111111 on #8e3140 = 2.39:1). Only the dark theme passes through such a frame, and when the browser starts the transition decides whether axe sees it, hence intermittent. Fix: `ui/theme.tsx` turns CSS transitions off (`data-theme-switching`, `styles.css`) for every `data-theme` change until one frame with the new colours is drawn; motion animations untouched. Test `ui/theme.test.tsx`. Spec unchanged.
Not done: the page-entrance fade (PageTransition, 0.5 s) can still be sampled mid-fade on a very slow machine in any theme (seen only with forced CPU throttling, gul/stone at opacity 0.91); the 1.7 s wait covered it in every normal run.
Next: Next steps unchanged.
Evidence: probe (switch at rest, axe 0–150 ms after): before 19/20 runs FAIL, after 0/20; at rest lang buttons and `.btn` 16.89:1. Web typecheck, lint, build PASS, vitest 54/54, e2e 3 runs in a row: 61/61, 61/61, 61/61 (`node e2e/run.mjs`, real API on SQLite).
## S46 — Admin bootstrap command (2026-11-05) [cloud worker]
Done: `python -m yondo_api.admin.bootstrap --phone … [--revoke]` (`apps/api/src/yondo_api/admin/bootstrap.py`): normalises with `normalize_uzbekistan_phone`, finds the user and adds `admin`. After CEO review: an **unknown phone is refused** (exit 1, nothing written: sign in once first; no create path), and a database error prints one masked line (exit 3, no traceback with the number). Idempotent; refuses suspended/banned/deleted; `--revoke` refuses the last admin (admin rows locked `FOR UPDATE` on PostgreSQL); `AdminAuditEvent` `admin_bootstrap`/`admin_revoke` with admin_id = the user's own id; masked phone only. Docs: `infra/deploy/README.md` "First admin" (Render Shell, DigitalOcean); DigitalOcean step 3 uses the command (sign-in first stays required). Tests: `apps/api/tests/test_admin_bootstrap.py` (10).
Not done: Next steps 00d — the rest of the beta code gaps.
Evidence: see the PR #14 description (verifier run on the final commit).
Commit: this entry's commits (branch `feat/admin-bootstrap`, PR #14 to `main`).

## S45 — Manual card-transfer payments for the beta (2026-11-05) [cloud chat]
Done: owner decision "first month without a payment API: transfers to my cards, I confirm by hand; one switch to the APIs later".
- `YONDO_PAYMENT_PROVIDER` = auto | manual | tezcheck.
- `payments/manual.py`: checkout = `/pay/<YND-XXXX-XXXX>` with the cards (`YONDO_MANUAL_PAYMENT_CARDS`, host env only), the exact amount (booking price + configured fee) and the transfer code.
  - `GET /payments/manual/{ref}`: the paying customer only.
  - `GET /admin/payments/manual` and `POST /admin/payments/manual/{ref}/received`: audited, no self-confirmation, idempotent, through the webhook's event path (extracted as `apply_verified_event`; its `system_message` is now defined before the try).
  - The webhook refuses manual events.
- Web: `/pay/:reference` page and Admin → Payments; 26 keys in each of uz/ru/en.
- `docs/payments-manual.md`; CLAUDE.md §7: two owner lines (government framing; manual payments, card numbers never in the repo).
Verifier: first review REJECT. Blocking issues, all fixed with regression tests:
- the cards were shown for cancelled or expired bookings; now only while the booking is `accepted` and not overdue;
- the customer page said "confirmed" when the money was flagged for a refund; there is now a `state` field (open / confirmed / refund_required / closed);
- confirming an overdue booking confirmed it; it now expires it first, so the money is flagged for a refund.

Also fixed:
- an audit row is written only when the payment is really applied;
- a companion who is also an admin cannot confirm;
- the webhook refuses `YND-` references;
- settings errors hide their inputs (card numbers in logs);
- the https host is checked.

Not done: mobile shows the web `/pay` page through the browser (in-app instructions after PR #13 merges); no "not received" button (an unpaid booking expires at its start); refunds are manual.
Next: verifier, PR; owner sets the env values on the host (list: `docs/owner-todo.md`).
Evidence:
- `tests/companions/test_manual_payments.py` 3 + `test_payments.py` 7 passed on PostgreSQL.
- Web typecheck/lint PASS, vitest 53/53, build PASS.
- Browser flow against the real API, fake cards, 5/5:
  - the customer sees the cards and the code;
  - another user gets 404;
  - admin "Money received" → booking confirmed;
  - the cards are hidden afterwards.
- Full suite: see the PR.

## S44 — Mobile app (Expo) on the owner-reviewed line (2026-11-05) [cloud chat]
Done: `apps/mobile` = one Expo app, role modes like `apps/web` (working default; the one-app vs two-apps decision is still the owner's).
- Screens: discovery, profile + 5-field booking, sign-in (phone + code, consent with versions), bookings + detail (companion accept/decline, cancel, payment only when `accepted` with one Idempotency-Key, 503 = unavailable), report/block via `booking_id`, SOS (112/contacts via the phone, moderator signal), settings (uz/ru/en, 1995/2026, `yondo`/`yondo-tun`).
- The uz/ru/en dictionaries, formatting, error texts, labels and legal versions are imported from `apps/web/src` (no copies); 7 new `mobile.*` keys in all three dictionaries. Brand icons from `design-prototype/brand/logo/png`. New CI job "Mobile app typecheck and bundle".
- Fixed during the smoke run: react-native-web 0.21 ignores `accessibilityState`, so tabs/chips/checkbox now use `role` + `aria-*` (radio groups for chips); signing out or in resets the tab stacks (another account's booking screen stayed open).
Not done: chat, meeting check-in, reviews, favourites, push, companion studio, gifts, SOS location (web only, listed in `apps/mobile/README.md`); no real iOS/Android device run.
Verifier: APPROVE (`94854c6`, PR #13); its non-blocking findings fixed in the next commit: a note when no web URL is set for the Terms/Privacy links, distinct accessible names for booking cards, `expo-constants` declared, signed photo URLs re-fetched after 4 minutes, the smoke fails if axe-core is missing. Known: a booking whose payment `failed` cannot be paid again on any client (web included): the server keeps one payment per booking (`uq_payment_single_booking`), and a new Idempotency-Key gets 409 `idempotency_key_conflict` (verifier, real API). Changing that is a backend/owner decision. An unreachable server at start-up shows the signed-out state while keeping the tokens.
Next: owner merges #10 → #11 → #12 → #13 (I resolve the WORKLOG/main.py/jobs.py conflicts after each); owner decides one app vs two apps.
Blockers: none for the code; a real-device run needs a phone with Expo Go and the API on a reachable URL.
Evidence: mobile `tsc` PASS; `expo export --platform web` PASS; `apps/mobile/e2e/smoke.mjs` 8/8 against the real API (DEMO seed) incl. axe on 4 screens; web typecheck/lint PASS, vitest 53/53, build PASS.
Commit: `94854c6` (app) + the follow-up commit with the verifier fixes (both on `port/mobile-app`).

## S43 — Gifts/vendor gaps: admin moderation list, vendor delete, audited publish (2026-11-05) [cloud chat]
Done: `GET /gifts/admin/products` (admin; incl. unpublished and sold-out; `published=`, `vendor_id=` filters) so an admin can find products to publish; `DELETE /vendor/products/{id}` (own, never-ordered products only; cart lines go with it; ordered = 409 `gift_product_in_use`, unpublish instead); admin publish/unpublish write an `AdminAuditEvent` (target = vendor user id, reason `gift_product:<id>`). Vendor orders/earnings stay 503 (no gift order or payout rules).
Not done (owner decision, asked): vendor profile/shop and approval before publishing, product photos in beta. Web screens for vendor/admin gifts: NOT IMPLEMENTED.
Next: verifier review, then a PR to `main` (owner merges).
Evidence: `tests/companions/test_gift_vendor_gaps.py` 2 passed (SQLite + PostgreSQL); gift tests 31 passed on PostgreSQL; full suite on PostgreSQL 347 passed; `export_openapi.py --check` PASS; web typecheck PASS.

## S42 — ID document + selfie verification, admin review in beta (2026-11-05) [cloud chat]
Done: `verification/` (table `identity_verifications`, migration 0018): user `POST /verification/me` (document type), raw-image `/me/document` and `/me/selfie` (re-encoded, EXIF stripped, private keys), `/me/submit`; admin queue `GET /admin/verifications` (presigned 5-minute image URLs) and `POST /admin/verifications/{id}/decision` (audited, no self-review). `DatabaseIdentityEligibility` is now the default identity gate (owner decision: in beta an admin approves by hand). Account erasure deletes the images.
Verifier: first review REJECT, blocking = erasure without storage cleared the keys while the objects stayed; fixed (a key is cleared only after its object is deleted; test). Also fixed: failed-save cleanup checks the row in a fresh transaction before deleting the upload; the audit reason is `identity_verification:<id>`, not the note (audit rows outlive erasure); docstring no longer claims revocation.
Not done: revoking a verified companion (no endpoint); image retention after a decision and audit of image views (owner decision); web screens for this flow.
Next: re-review by the verifier, then a PR to `main` (owner merges). The hourly job passes real storage only with the S3 PR (#10).
Evidence: see the PR description (focused tests, full suite on SQLite and PostgreSQL, migration up/down).

## S41 — S3-compatible photo storage adapter (2026-11-05) [cloud chat]
Done: `integrations/s3.py` (dependency-free AWS SigV4: signed PUT/DELETE, presigned 5-minute GET, path or virtual-hosted style, separate public origin), wired by `YONDO_STORAGE_BACKEND=s3` in `integrations.s3.build_object_storage` (API and the hourly `python -m yondo_api.jobs`, so scheduled erasure deletes the objects); default `disabled` keeps uploads at 503; an injected storage (demo `MemoryStorage`, tests) still wins. Env examples and both deploy READMEs updated.
Not done: a run against a real bucket (no Docker/MinIO in the cloud sandbox; the MinIO binary URL answers 410).
Verifier (independent agent): first review REJECT, blocking = the hourly job erased accounts with storage=None, so photos stayed in the bucket; fixed (job builds the same storage, test added). Also fixed: signed Host = what httpx sends (no user-info/default port); staging/production need an https public storage origin. Re-review: see the PR.
Next: owner creates a private bucket + keys; port (2) ID + selfie verification.
Evidence: `tests/test_s3_storage.py` 4 passed (AWS reference presign vector; signed path-style PUT/DELETE; adapter selection); header signatures compared with botocore's `S3SigV4Auth` at the same timestamp: MATCH for 3 requests (space and `+=` in keys), scratch-only, botocore not added as a dependency; backend 340 passed + 9 skipped (SQLite); ruff PASS; OpenAPI check PASS.
## S40 — `main` switched to the owner-reviewed line; PR #8 reverted (2026-11-05) [cloud chat]
Done: found that `main` (old Phase 6) had received PR #8, a parallel implementation (Phases 7-18, `apps/admin`, Expo `apps/mobile`) built without knowledge of `design/prototype`. Owner chose this line as the main one. Branch `ccr-098c28d7-jr8exe` was reset to `main`, `git revert -m 1 ea8f549` (tree == pre-PR #8 `main`), then `origin/design/prototype` merged (tree == `design/prototype` except this WORKLOG). No force-push of shared branches; `design/prototype` untouched.
Not done: porting the four missing parts (Next steps 000a); `ccr-15294129-n60ucy` WIP not merged (unverified).
Next: merge this PR after green CI (first CI run of this line: CI triggers only on `main` pushes and PRs), then the four port PRs.
Evidence: local run on the merged tree: ruff PASS, `export_openapi.py --check` PASS, web lint/typecheck PASS, vitest 53/53, build PASS; backend pytest: see the PR description.
## S39 — Removed "til mashqi" (language practice) from the whole project (2026-10-29)
Done: owner decision 2026-10-29. Removed the phrase from `marketing/ad-video` (`build_timeline.py` UZ+RU lines and chips, `README.md`, `mk_preview.py`, `server_video.py` seed bio), `infra/deploy/demo/demo_app.py` seed bio, and the prototype mock service text `Ingliz tilida suhbat` -> `Erkin mavzuda suhbat` (`mockapi.js`; rebuilt with `node design-prototype/prototype/build.js`: only that string changed in `index.html` and `screens/0N-*.html`). Profile languages / `language` filter kept on purpose. CLAUDE.md §7 got the rule.
Not done: native-speaker copy review; real `apps/web` i18n already had no such text (grep: 0 hits).
Next: if the promo video is re-cut, the line is now "suhbat va sayr uchun" / chips Suhbat - Sayr - Kofe.
Commit: this entry's commit.

## S38 — Verifier review of the S37 commits, S37 notes committed (2026-10-28)
Done: new chat after a context reset re-read CLAUDE.md, AGENTS.md, memory and this WORKLOG, then ran the independent verifier agent (read-only) over `47e1bd7`, `814684f` and the uncommitted CLAUDE.md/WORKLOG edits: **APPROVE**, no required fixes. Evidence (verifier run, SQLite, `PYTHONPATH=D:/Yondo/apps/api/src`): backend 336 passed + 9 skipped; demo harness 8 passed (CI invocation from `apps/api`); `ruff check .` in `apps/api` PASS; `export_openapi.py --check` PASS; secrets scan clean; the regression test covers the shallow, image-like and repo layouts.
Not run: the live Render/Neon claims (taken from S37), web vitest, e2e. Notes: the venv's editable `yondo_api` points to another worktree (`copilot-worktrees\...`): run `pip install -e apps/api` from `D:\Yondo` or set `PYTHONPATH`; `infra/deploy/demo` has 5 pre-existing ruff findings (I001, FURB162), CI does not lint that folder. CLAUDE.md follow-up at the owner's word ("Ha, o'zgartir"): memory path made generic, the "uncommitted S37 doc edits" line rewritten; this two-line change was committed on the owner's explicit approval, without a second verifier run.
Admin phone (2026-10-29): at the owner's word Claude set `YONDO_DEMO_ADMIN_PHONE` in Render → Environment (the owner's own number, after the warning that the on-screen OTP makes it act like a password; not stored in the repo). Manual redeploy of `67f02e0` is **Live**, the start succeeded (a bad number would stop it) = PASS. **Not run:** the admin login itself (needs the owner's own consent screen). New owner decision: password login, see Next step 00a and CLAUDE.md section 7.
Commit: this entry's commit.

## S37 — First persistent deploy on Render: api_dir bug fixed, Neon database created (2026-10-28)
Done: owner has no money, so the free path: Neon org `yondo` (Free plan; the first org was Vercel-managed and could not create projects, the Vercel route needed an e-mail the owner cannot read) with project `yondo-demo` (AWS US West 2, pooling off), connection string pasted by the owner into Render `YONDO_DEMO_DATABASE_URL`. **The first persistent deploy failed on Render:** `demo_persist.api_dir()` built `here.parents[2]` eagerly; in the image the harness lives in `/app` (one ancestor) so every persistent start died with `IndexError: 2` before migrating (the repository layout and my clean-venv check hid it). Fixed (candidates built lazily) + regression test `test_api_dir_resolves_in_the_shallow_container_layout`; the CI Docker smoke test runs SQLite mode and cannot catch this class.
Result: redeploy of `47e1bd7` is **Live** and the logs show `PERSISTENT_MODE=on DEMO_PAYMENT=on TEZCHECK=off` (the previous deploy: `PERSISTENT_MODE=off`); the availability top-up ran in the background; live `demo_payment_check.py` 14/14 PASS on the Neon-backed demo; the DEMO customer had 4 bookings (2 seeded + 2 from the check). Persistence across a restart is verified by the next deploy (this commit): the count must stay 4 and the log must say `SEED_SKIPPED`.
Not done: Neon free compute auto-suspends, the first request after idle is slower; the stray Vercel resource `yondo-demo` (empty, not connected) can be deleted; `YONDO_DEMO_ADMIN_PHONE` is still unset on Render, so nobody can open `/admin` (owner decision: which phone).
Commit: this entry's commit.

## S36 — Telegram Gateway login codes, Docker CI job, multi-agent roles (2026-10-28) [cloud chat]
Done (multi-agent, owner order: no passwords, start with Telegram Gateway; the **verifier agent owns commits**): merged `origin/design/prototype` (0f2de4c) into the cloud branch `ccr-15294129-n60ucy`. Researcher: `docs/otp-telegram-gateway.md` (Telegram's own pages were unreachable → nothing tagged official). Backend: `OtpDelivery.channel`, response field `delivery_channel`, errors `otp_channel_unavailable` (422) / `otp_delivery_failed` (502), settings `YONDO_TELEGRAM_GATEWAY_TOKEN/BASE_URL/TIMEOUT_SECONDS`, `select_otp_provider`, adapter `auth/telegram_gateway.py` (one request, never retried, table-driven error mapping, no token/phone/code in logs or exceptions), PostgreSQL advisory lock per phone in `issue_otp`. Demo harnesses (`infra/deploy/demo/demo_app.py`, `marketing/ad-video/server_video.py`) are pinned to the on-screen code; tests/fixtures pinned too. Web: Telegram layout in `Login.tsx` (only when `delivery_channel == 'telegram'`; dev banner unchanged), digits-only 6-char code field, new uz/ru/en keys, 10 new Login tests, e2e steps with stubbed responses. DevOps: CI job `docker-image` (build `infra/deploy/Dockerfile` + `/health` + `/` smoke).
Merge with the S35 chat (`origin/design/prototype` 128000a, same feature built in parallel): ONE adapter, our names kept. Delivery is now two-step as live-verified in S35: `checkSendAbility` first, then `sendVerificationMessage` with `{phone_number, code, ttl 300, payload, request_id from the check}`; at most 2 requests, never retried, a failed check sends nothing, our table-driven error map (`PHONE_NUMBER_*` → 422 `otp_channel_unavailable`, everything else → 502 `otp_delivery_failed`) applies to both calls. Dropped from S35 (names differ from ours): its telegram-specific 422 error code, the 503 it used for delivery failures (`otp_delivery_unavailable` stays for "not configured"), its provider-selection function, its extra API-URL setting, its 6 test cases (covered by the 96-item two-step test file). Kept from S35: `try_telegram_gateway.py` (adapted to structlog, prints only method + error string), `docs/login-telegram-gateway.md` (rewritten for the merged reality), the live findings (also in `docs/otp-telegram-gateway.md` §14). Test nits fixed: `test_auth.py` fixture pins `telegram_gateway_token=None`; the settings-defaults test no longer depends on exported `YONDO_TELEGRAM_GATEWAY_*`.
Evidence (after the merge): backend SQLite 336 passed + 9 skipped, PostgreSQL 16 345 passed + 0 skipped, demo harness 7, ruff + OpenAPI PASS, all also green with a fake `YONDO_TELEGRAM_GATEWAY_TOKEN` (and `_BASE_URL`) exported; web typecheck, lint, build PASS, vitest 53/53, e2e 60/61 — the one failure is the `yondo-tun` axe contrast flake below, which fails the same way (60/61) on the pre-merge sources in the same sandbox. Before the merge: backend SQLite 288 passed + 9 skipped, PostgreSQL 16 297 passed + 0 skipped (incl. 3 concurrent first requests → 202 + 429 + 429, exactly one send; the test fails without the lock), demo harness 7, ruff, OpenAPI check PASS (verifier re-ran all); web typecheck, lint, build PASS, vitest 53/53 (was 42), e2e 61/61 (first run 59/61: one real bug fixed, one axe contrast failure in theme `yondo-tun` on /login that did not recur — unconfirmed flake).
Not done / unverified: the S35 live test (owner's own number, 2026-10-28) verified the two-step flow, JSON bodies, `ttl` 300, our own code, a +998 number and an individual account; **still unverified**: the exact "no Telegram" / "no balance" error strings (assumed `PHONE_NUMBER_*`; if different the user sees 502 "try again"), the `payload` field (never sent live), that success arrives as HTTP 2xx (we require it), the sender name shown to the user, other operators/users and the price, card top-up. The Docker image still has never been built (no daemon in the sandbox; first run = GitHub Actions, which triggers only on `main`/`codex/**` pushes and PRs). SMS fallback, WhatsApp, passwords, delivery-report callback: NOT IMPLEMENTED. Known limits: advisory lock + DB connection held across the Telegram call (timeout 10 s); `{"ok":true}` without `result` counts as sent; `login.lead` cannot say "Telegram" before sending.
Gate waived by the owner: the third verifier (review of the merge with the S35 chat) died on the account's 5-hour usage limit before approving; the owner then said "everything is great, no need to verify, just push". The merge commit was concluded by the commander after the integrator's full runs plus a quick re-run (ruff, OpenAPI check, 127 passed + 1 skipped in the auth/otp/telegram tests) — NOT independently re-reviewed; the earlier commits (5e82587, e27e85d, ecaeb9e, 8a093bc) were verifier-approved. e2e on the merged tree: 60/61, the only failure is the known axe contrast flake in theme `yondo-tun` (also seen on a pristine pre-merge export).
Branch: pushed to `ccr-15294129-n60ucy` and, as a fast-forward at the owner's order, to `design/prototype` (this redeploys the public Render demo; the harness is pinned to the on-screen code, the Dockerfile is unchanged since S31).
Commit: the merge commit on top of e27e85d (see git log).

## S36 — DigitalOcean production package, domain-independent (2026-10-28) [local chat]
Done: owner: domain later is fine if it adds no work. It adds none (one `DOMAIN` variable + a DNS A record), so the package was built now: `apps/api/Dockerfile` (production API: `alembic upgrade head`, then uvicorn; non-root; healthcheck), `infra/deploy/digitalocean/` (`docker-compose.yml`: caddy + api + jobs loop + postgres + redis, only 80/443 exposed; `Dockerfile.web` = web build + Caddy; `Caddyfile`: DOMAIN or `:80`, automatic HTTPS with a domain; `.env.example`; `backup.sh` nightly pg_dump; Uzbek `README.md` with the Droplet steps, first-admin SQL, update/backup/restore).
Verified natively (no Docker) on PostgreSQL 16 with production settings: 17 migrations apply and the second run is a no-op; `/health` 200, `/docs` 404, discovery 200 from the real DB, OTP request without a Telegram token = **503** (no on-screen code). The first 500s were a Windows-only launcher artifact (uvicorn forces the Proactor loop, psycopg async cannot use it); fixed in the test launcher only, Linux containers unaffected.
Not verified: Docker builds, Caddy config, Compose healthchecks/depends_on, HTTPS issuance (needs the domain), restore of a backup. Not built: S3/MinIO photo adapter (photo upload fails in production), identity verification, admin bootstrap command (SQL in the README), TezCheck needs the domain, Telegram needs a funded balance for numbers other than the owner's.
Commit: this entry's commit.

## S35 — Owner answers: DigitalOcean for now, TezCheck for individuals, own phone for now (2026-10-28)
Done: recorded in CLAUDE.md §7, the decision brief (#11 resolved for payments, blocker reworded) and `docs/payments-tezcheck.md`. Checked: DigitalOcean is **not free** — GitHub Student Pack credit (official page says $100/year, forum posts say $200; unverified for 2026), a marketing line says $200 for the first 60 days; card or PayPal required, Uzbek card acceptance unverified. Eskiz: community packages use sender "4546"; 85 UZS/SMS from a Bitrix24 listing; whether OTP must use a service route rather than advertising and whether individuals can sign a contract: not confirmed (ask Eskiz, notify.eskiz.uz). No code changed.
Later the same day: DigitalOcean confirmed (his Visa card works). Owner wants the code delivered by Telegram/WhatsApp instead of on screen, and asked about adding passwords; research: Telegram Gateway $0.01/code (Telegram's page; Uzbekistan availability and individual sign-up unconfirmed), `OtpDeliveryProvider` is the plug-in point, not built yet; passwords not recommended now.
Telegram login built the same day: `TelegramGatewayOtpProvider` (`auth/telegram_gateway.py`: checkSendAbility → sendVerificationMessage with our code; in the S36 merge the errors became 422 `otp_channel_unavailable` for numbers without Telegram and 502 `otp_delivery_failed` otherwise), `YONDO_TELEGRAM_GATEWAY_TOKEN`, provider selection in `main.py` (now `select_otp_provider`), demo harness pinned to the on-screen code, 3 i18n strings, `login.lead` no longer says SMS; `docs/login-telegram-gateway.md`. Mocked-transport tests only (9 new + auth 9 passed); the real gateway was never called (owner creates the account; funding via Fragment).
Live test PASS (2026-10-28, owner's own number via `apps/api/try_telegram_gateway.py`): two-step flow, JSON bodies, `ttl` 300 and our own code accepted, +998 number works, account opened by an individual; code delivered to Telegram and matched. Not tested: other users' numbers (balance must be funded via Fragment), error strings.
Next: owner answers the remaining closed questions (see the reply prompt in `reports/`); then CI Docker build check, DigitalOcean deploy how-to only after the owner confirms payment method and domain.
Commit: this entry's commit.

## S34 — Cloud branch merged, brief completed (2026-10-28)
Done: owner said "Birlashtir": `origin/ccr-15294129-n60ucy` (S33 decision brief + `main`'s two docs) fast-forwarded into `design/prototype` (no conflicts). Cross-checked the brief against the 7 local research notes (`research_notes/`, git-excluded) and added what it lacked, each tagged **[Y]**: legal entity / bank account as a go-live blocker and new owner decision #11 (Payme Business needs a registered entity; same entity = data operator; TezCheck onboarding for individuals unknown), the open legal question whether phone numbers count as telecom-user data + the 29 Jul 2026 adequacy list, SMS sender-ID lead time (Ucell blocks unregistered names since 3 Aug 2026; Eskiz ~85 UZS/SMS), closed-beta length 6–8 weeks, and a Tashkent-VPS vs EU-VPS comparison (the two research notes disagree: law note favours Tashkent, hosting note favours EU; recommendation for beta = Tashkent, owner decides).
Not done: all prices/lists are from search summaries, official texts (ZRU-1125, the 29 Jul resolution) unread; a lawyer must confirm. No code changed, so no test run.
Commit: this entry's commit.

## S33 — Decision brief for the owner (2026-10-28)
Done: merged `origin/design/prototype` (84c799c) into the cloud working branch `ccr-15294129-n60ucy` (it only had `main`'s two doc commits; clean merge). Wrote `docs/decision-brief-2026-10-28.md` (Uzbek, one table per topic): hosting (Render+Neon stays for demo; Toshkent VPS recommended for closed beta; Oracle Always Free only as staging; university PCs not recommended), data localization (2019 law + 26 Mar 2026 amendment, lawyer must confirm), one app with two modes + separate admin, screens must-have/optional, 10 owner decisions, intro/onboarding/video plan, demo-wording rule, go-live gate.
Found: **ROADMAP Phase 20 lists "bir nechta vendor", but `apps/web` has no gifts/vendor screens** (API only) — reported as owner decision #10, ROADMAP not edited (AGENTS.md).
Not done: the 7 local notes in `research_notes/` were NOT available in this cloud session (git-excluded), so claims are tied to repo files and today's web search instead of the notes; Oracle/Kun.uz pages could not be fetched here (host not allowed), facts come from search summaries; fee/cancel/refund/payout not invented. Step D (animation/onboarding/video) waits for the owner's approval. No code changed, so no test suite was run.
Branch: pushed to `ccr-15294129-n60ucy` only, NOT to `design/prototype` (a push there auto-deploys the public Render demo; no instruction to deploy was given).
Commit: this entry's commit.

## S32 — TezCheck payment adapter (2026-10-28)
Done: owner: "adapt payment to TezCheck (tezcheck.uz); Click/Payme merchant contracts are not needed for it; a domain must be bought first". Read the public API docs (`docs/payments-tezcheck.md`) and wrote `TezCheckPaymentProvider` (`apps/api/src/yondo_api/payments/tezcheck.py`) behind the existing `PaymentProvider` interface: `POST /bills` with `Idempotency-Key`, provider reference = bill id, webhook HMAC-SHA256 check (`{timestamp}.{delivery}.{raw body}`, ±300 s, rotation-safe), `payment.succeeded`/`payment.failed` only, test-environment events refused unless `YONDO_TEZCHECK_ACCEPT_TEST_PAYMENTS` (never in production). Settings + startup validation (token without webhook secret refuses to start), wiring in `create_application`, `httpx` is now a main dependency of `apps/api`, demo image uses the real adapter when the token is set, `render.yaml` declares the three secret names. Fee/cancellation/refund policy untouched (owner decisions).
Not done: **never run against the real TezCheck** (needs the domain, cash desk, API key, webhook secret from the owner); refund endpoint not documented by TezCheck; webhook amount is not compared with the stored payment; unpaid bill is not cancelled when a booking is cancelled; open questions for TezCheck support are in the doc.
Evidence: 9 new tests (`tests/companions/test_tezcheck.py`: request shape, signature accept/reject/stale/rotation, test-environment gate, settings validation, wiring, full checkout → signed webhook → booking confirmed with the real adapter on a mocked transport); full backend suite 221 passed + 8 PG-only skipped (was 212), demo harness 6 passed, ruff and OpenAPI contract PASS.
Also: the 7 research notes (hosting, Uzbek law/providers, one app vs two, customer pages, companion/admin pages, intro/onboarding/video, demo→launch) are complete in `research_notes/` (git-excluded); the synthesis brief for the owner is NOT written yet. Master prompt for a new chat: `reports/Master prompt for the next chat.md`.
Commit: this entry's commit.

## S31 — Review fixes for S28–S30 (13 findings, all fixed) (2026-10-28)
Done: `/code-review xhigh` on the S28–S30 work reported 13 findings; every one is fixed. Paths below are the new ones (**the S28–S30 entries still say `apps/web/e2e/…`: the harness moved to `infra/deploy/demo/`**, `apps/web/e2e/server.py` is now a thin entry point to the same code).
- Altitude: `demo_app.py` / `demo_payment.py` / `demo_persist.py` live in `infra/deploy/demo/`; the Dockerfile runs `demo_app.py`; e2e and the public demo share it.
- Admin phone: `YONDO_DEMO_ADMIN_PHONE` is normalized with the API's own rule (`+998 90 …`, `909990001` … all work) and a bad value stops the start with a clear message; before, a spaced spelling locked the admin out.
- Half-seeded database: seed is bracketed by a marker (table `demo_seed_state`); a start that died while seeding is wiped (`DROP SCHEMA public`) and seeded again, a complete or marker-less database is never wiped.
- DEMO payment is now the web app's own page `/demo-pay/:reference` (`DemoPay.tsx`, i18n uz/ru/en); the server endpoints accept only the paying customer (companion/anonymous refused) — replaces the unauthenticated Python page.
- Availability top-up runs in the background after the port is open and posts only the new day daily; unknown DEMO phones are skipped (no stray accounts); phones are shared constants.
- `render.yaml` declares `YONDO_DEMO_DATABASE_URL` (sync: false); README: persistent mode keeps personal data (old "deleted at restart" claim fixed), local-run snippet creates `e2e\.tmp`.
- Tests: `infra/deploy/demo/test_demo.py` (6, added to the CI `api` job) + `demo_payment_check.py` (re-runnable, shared with pytest, also usable against a live server). The edit of `docs/legal/pre-publication-checklist.md` was reverted (AGENTS.md: no policy-document edits unasked); the fonts note stays here in WORKLOG.
Ultrareview: `/ultrareview` refused (diff vs `main` = 356 files / 54,783 lines; limits 500 / 8,000). Local branch `ultrareview-base` (= `57d81bc`, not pushed) gives a small diff: `/code-review ultra ultrareview-base`.
Evidence: pytest demo 6 passed; vitest 42/42; tsc, eslint, build PASS; e2e 59/59. Real PostgreSQL 16.15 (same unsigned EDB zip, local only, deleted again): first start with a pasted `psql '…'` line and `+998 90 999 00 02` → admin only that number; DEMO payment CLI 14/14; restart keeps data and skips the seed (port open in 2 s); `running` marker → wipe + reseed (7 users, 2 bookings, marker complete); container layout (`/app/api`, clean venv) → 17 migrations, pages 200.
Not done: real Neon database (owner), Docker image build (Docker Desktop off), Neon TLS/auto-suspend.
Commit: this entry's commit.

## S30 — Persistent demo mode (free PostgreSQL such as Neon) (2026-10-28)
Done: owner: "free DB/servers are fine to start; I create the Neon account and put the connection string into Render myself". `apps/web/e2e/demo_persist.py` + `server.py`: with `YONDO_DEMO_DATABASE_URL` the demo uses that database (accepts `postgresql://`, `postgres://` or a pasted `psql '…'` line), runs the real Alembic migrations at every start, seeds only while there are no users, tops up DEMO companions' availability for 14 days (at start and daily), and runs the hourly job logic every 15 min (no cron on a free web service). Admin in this mode = exactly `YONDO_DEMO_ADMIN_PHONE`, nobody if unset: found while testing that a database first seeded by a local (loopback) run kept the well-known admin number, so every start now strips the admin role from everyone else. The connection string is read from the environment only and never printed. Windows: server.py uses the selector event loop (psycopg async cannot use Proactor). README: Neon step-by-step.
Not done: the real Neon database (the owner creates it); S3/MinIO adapter for photos; Redis (chat realtime). Neon-specific behaviour (TLS, auto-suspend) could not be tested locally.
Evidence: SQLite file in persistent mode: restart keeps data and skips the seed; admin phone added/removed/changed as specified. Real PostgreSQL 16.15 (EDB Windows zip, unsigned, official domain, run only on 127.0.0.1, then deleted; `D:\tools\pgtest\pgsql` kept for local PG tests): 17/17 migrations incl. btree_gist, seed, restart keeps the booking, admin lockdown, DEMO payment check 10/10 (real row locks). Full e2e on the default harness (SQLite, payment off): 59/59 PASS.
Commit: this entry's commit.

## S29 — DEMO payment provider: the demo can complete a booking (2026-10-28)
Done: owner: "use test tokens for now, real CLICK/other keys later; free servers/DB are fine to start, plan by user count later". `apps/web/e2e/demo_payment.py`: `DemoPaymentProvider` (HMAC-signed events into the REAL `/payments/webhook`), DEMO pay page `/demo-pay/{ref}` (confirm / reject), labelled DEMO fee 0; on only when an https `YONDO_DEMO_PUBLIC_URL` / Render's `RENDER_EXTERNAL_URL` exists, otherwise the honest 503 stays. API code untouched (provider injected by the harness). Dockerfile copies the module; README explains how real CLICK/Payme plugs in (new `PaymentProvider` class + the owner's keys in host env vars).
Not done: real CLICK/Payme adapter (needs the owner's merchant keys), fee/cancellation/refund policy (owner), S3/MinIO adapter (only the `ObjectStorage` protocol exists → photo upload says unavailable), persistent PostgreSQL mode for the demo (needs a free DB, e.g. Neon, created by the owner).
Evidence: `e2e/demo_payment_check.py` 10/10 PASS on a local harness (checkout → page → confirm → booking confirmed; confirm twice idempotent; forged webhook 401; reject keeps booking accepted); full e2e 59/59 PASS with the default (payment-off) config. Live (https://yondo-demo.onrender.com) after the redeploy: same 10/10 PASS, and the DEMO page button pressed in a real browser → booking `confirmed`.
Commit: this entry's commit.

## S28 — Handoff verification on Windows, 5 fixes, self-hosted fonts, free-hosting demo image (2026-10-27)
Done: local `design/prototype` was 29 commits behind; fast-forwarded to `c7f9b87`. Ran the whole check list and a manual tour (built-in browser, localhost only). Findings → fixes:
- FAIL→fixed: `/terms` and `/privacy` rendered as one `<h1>` on Windows (`core.autocrlf` makes the `.md` files CRLF; `Markdown` split on `\n\n`). `LegalPage.tsx` normalises line endings; test added.
- FAIL→fixed: booking error `availability_not_found` (409) had no i18n key and showed "data changed". Added `err.availability_not_found` (uz/ru/en). 39 other backend codes still lack a key (gifts/beta/vendor not in web, 404/422 fall back sensibly).
- FAIL→fixed: login field is prefilled `+998`; a pasted/typed full number became `+998+998…` and was rejected. `dedupePhonePrefix` in `lib/format.ts` (+ test).
- FAIL→fixed: `e2e/run.mjs` spawned `npx` (breaks on Windows/Node 24); now runs vite through `node`.
- Google Fonts → self-hosted `@fontsource-variable/*` (5 families, OFL). No request leaves the app (checked in the browser). **OPEN (owner):** `privacy.md` §10 "Shriftlar" bullet is now untrue; edit it with the next legal version.
- `infra/deploy/` + `render.yaml`: one image = API + web on one port for a free host (uses the e2e test doubles; `e2e/server.py` got 3 env hooks: host, private admin phone, web dist). Tested natively on :8100; Docker image NOT built (Docker Desktop not running). Render Blueprint created by the owner (2026-10-27): first deploy **FAILED** — `httpx` and `aiosqlite` are dev-only extras of `apps/api`, so the image lacked what `server.py` imports. Fixed in the Dockerfile and checked in a clean venv on D: (main deps only: both missing; with the two added: seed + `/health` + SPA + API 200). Redeploy went live (`/health` 200, SPA + API + login OK). **Found live: `+998901110001` was admin** (the private admin phone was not applied in Render), so with the on-screen OTP anyone could open the admin console. Fixed fail-closed in `e2e/server.py`: on a non-loopback bind an unset/empty `YONDO_DEMO_ADMIN_PHONE` yields a random unknown admin number (checked locally: well-known phone → 403, seed still works). Owner must set the variable in Render → Environment to use `/admin`. Live demo: https://yondo-demo.onrender.com (Render free, Blueprint "Yondo", branch `design/prototype`, redeploys on every push; data resets). Live check after the fix PASS: SPA routes, missing API/asset = 404, API, customer login, customer → admin 403, well-known admin phone 403.
Not done: realtime chat (socket needs Redis; no Redis in the demo) = NOT IMPLEMENTED; owner items (operator name, SMS/identity provider, payment/fee, backups); native-speaker review; real-device tests; old spelling in `design-prototype/` + `marketing/`; `ruff format`; `apps/mobile`.
Evidence: API SQLite 212 passed + 8 skipped (PG-only), ruff, OpenAPI check PASS; web tsc, eslint, build, vitest 39/39 PASS; real-backend e2e 59/59 PASS (Edge via `CHROME`); one run under heavy load had 2 `goto /help` timeouts, not reproducible. Manual PASS: search "Toşkent"/"Toshkent", booking, companion accept, payment 503 text, SOS dialog (no request sent), settings alphabet+theme.
Env note: C: was full (npm global install of `omniroute` died with ENOSPC; partial dir removed). A 2 GB `.omniroute-*` leftover from 2026-10-26 in `%APPDATA%\npm\node_modules` is not ours and was left alone. Owner asked for OmniRoute (AI gateway, unrelated to the product code): installed `omniroute@3.8.52` under `D:\tools\npm-global` (not on PATH, server never started; npm 11 skipped its 7 install scripts; default dashboard password is CHANGEME: set one before first run). e2e "legal pages" step now asserts section headings, so the CRLF bug cannot return unnoticed.
Commit: this entry's commit.

## S27 — Promo video: profile pictures + live waving portrait; RU via the app's own locale (2026-10-27)
Done: owner: "add pictures where there are none (it's an ad)" + "bring the frame to life (a gesture)". Illustrated portraits (brand palette, not photos of real people) for Madina/Jasur/Sevara + 2 gallery scenes, uploaded by the seed through the real photo endpoint; test storage served by `server_video.py`. In the video the in-app profile photo comes alive (arm rises, waves hello, head sways) in both formats. Air-kiss not done (product rule: no romantic imagery). Fast-forwarded to S22–S26 first (6 remote commits); capture adapted (consent checkbox; RU through the app's top-bar locale switch, `ru-dict.json` only for seed data; deterministic profile scroll + photo box).
Evidence (PASS): 4 × 20 shots, 0 errors; RU leftovers only Yondo/UZ/RU/EN/SOS/Magic City/IDs; stills + rendered frames checked (overlay aligned on phone and browser); 4 files: uz 44.93 s I=-14.7 LUFS, ru 40.50 s I=-14.3 LUFS, 1080×1920 + 1920×1080; delivered in chat (not committed).
Commit: this entry's commit.

## S26 — Web: booking detail (payment, meeting, chat, review) + notifications (2026-10-23)
Done: owner: "server at the end, do the rest". `apps/web` now covers the whole booking lifecycle on top of the existing API (no backend change):
- `/bookings/:id`: payment only when `accepted` (stable `Idempotency-Key` per booking; 503 shown as unavailable, never "declined"/paid), meeting check-in → start → finish (server rules), chat with polling + labelled system events + read cursor, review after `completed` (1–5 stars + comment), report + SOS. Bookings list links "Batafsil".
- `/notifications` (kind labels, open booking, mark all read) + unread badge in the Profile menu.
- e2e seed: one DEMO confirmed booking written directly to the DB (no payment provider exists) so the meeting/SOS/review path is testable.
Not done: realtime chat socket (polling used); payment provider, production host (owner: server/deploy last).
Evidence (PASS): tsc, eslint, build, vitest 37/37; real-backend e2e 59/59 (new: accept → 503 payment shown honestly → notification; chat both ways, both check in, start, SOS moderator signal recorded, both finish, review 5/5, chat read-only).
Commit: this entry's commit.

## S25 — SOS in web, booking slot expiry, block via booking, job scheduling (2026-10-23)
Done: owner approved "all" of the next stage.
- SOS (`apps/web/src/ui/Sos.tsx`): header button (signed in), Help, confirmed/active bookings. Dialog = confirmation; `tel:112`; trusted contacts via `sms:`/`tel:` of the user's phone; geolocation only after a tap and only into the SMS text; moderator signal (existing API) only for an active meeting; honest wording everywhere.
- Booking slots (owner text): overlap already guarded (app check + PG GiST exclusion) — PASS. New status `expired` (migration 0017): pending/accepted bookings past their start can no longer be accepted (`booking_expired`) or paid; sweep `bookings/expiry.py`; slot released.
- Block via booking: `PUT/DELETE /safety/bookings/{id}/block`, `GET /safety/blocked-bookings`; Bookings page Block/Unblock with confirmation.
- `python -m yondo_api.jobs` = booking expiry + account erasure (old `account.jobs` kept as alias); `infra/jobs/` systemd timer + cron + README (hourly).
- Fixed: every Dialog now portals to `body` (header `backdrop-filter` clipped the SOS dialog off-screen).
Not done: meeting check-in/start/end UI in web (so "active" meetings only arise via API); a production host to install the timer (OPEN, ops).
Evidence (PASS): API SQLite 212 passed + 8 skipped; PostgreSQL 16: 220/220, decision tests 50/50; migration 0017 up/down/up on SQLite + PG; ruff; OpenAPI export. Web: tsc, eslint, build, vitest 36/36; real-backend e2e 57/57 (new: SOS dialog with mocked geolocation + contact SMS link, block/unblock via booking).
Commit: this entry's commit.

## S24 — Account deletion (30 days), in-app support, Terms/Privacy pages + consent (2026-10-23)
Done: owner decisions of 2026-10-23 (attachment: privacy + terms drafts, decision table).
- API (migration 0016): `account_deletion_requests` (request/cancel, one pending per user, due after 29 days), erasure job `account/deletion.py` (de-identify user + clear personal data, keep bookings/payments/reviews/chats/safety/audit/consents; photo objects deleted when storage is configured), `python -m yondo_api.account.jobs` + `POST /admin/account-deletions/process-due` (audited); new status `deleted` (auth blocked, admin cannot set/revert). Pending accounts hidden from discovery and cannot book.
- API: `user_consents` + `/legal/versions`, `/account/consents` (non-current version refused); `support_requests` + `/support/requests`, `/admin/support/requests[/{id}/reply]` (audited).
- Web: `/terms`, `/privacy` (owner drafts adapted to the real data inventory: Google Fonts is the only external service; no e-mail), unticked consent box on login, consent gate, Help → support form + my requests, Profile → delete account (confirm box, pending/cancel), Settings links, admin pages Requests + Deletion requests.
- Not done (owner: next stage): SOS in web, block by booking. OPEN: operator name, backup retention, scheduling the daily job — `docs/legal/pre-publication-checklist.md`.
Evidence (PASS): API SQLite 210 passed + 8 skipped; PostgreSQL 16: 218/218, decision tests 50/50; migration 0016 up/down/up on SQLite + PG; ruff; OpenAPI export. Web: tsc, eslint, build, vitest 34/34; real-backend e2e 55/55 (new: legal pages, consent gate, support round trip, deletion refused/requested/cancelled). Only a CSS spacing tweak of `.legal-doc` came after the e2e run (checked by screenshot).
Commit: this entry's commit.

## S23 — Two Uzbek alphabets (web + API), Help & safety, Profile/Settings rework (2026-10-23)
Done: owner: "ikki variant bo'lsin, backendni ham mosla; shikoyat/yordam bo'limi; profil va sozlamalarni o'xshash ilovalardek tuzat".
- i18n: 1995 spelling derived from the 2026 `uz.ts` (`toUz1995`, round-trip = old dictionary, 0 diffs); default by date (1995 until 2027-04-22); Settings alphabet picker; Uzbek dates formatted by hand ("23-oktyabr 2026, 05:51"; Chromium printed "2026 M10 23").
- API: migration 0015 `users.ui_locale` (`uz-Latn-1995|uz-Latn-2026|ru|en`, partial `PUT /auth/profile`, in `/auth/me`); client syncs it across devices. Discovery `q`/`city` fold both alphabets + apostrophe shapes (`discovery/textfold.py`).
- Reports: `POST /safety/reports` with `booking_id` only derives the counterparty (option C, reports only; `report_target_required`). Web: "Report a problem" on each booking.
- `/help` (112, how to report, my reports, trusted contacts, FAQ, support status, beta feedback if enrolled); Profile hub menu; Settings groups (language+alphabet, look, account, privacy & safety, about+version); footer links.
- Fixed: `PageTransition` left `filter: blur(0px)` → fixed booking bar was positioned relative to the page (now portal + `transitionEnd`).
Not done / NOT IMPLEMENTED (stated in the FAQ): account deletion (needs owner retention rules), support channel, SOS + meeting flow in web, block by booking, terms/privacy docs. Competitor research run BLOCKED (research usage limit); IA based on common app patterns.
Evidence (PASS): API SQLite 206 passed + 8 skipped; PostgreSQL 16: 214/214, decision tests 50/50; migration up/down/up on SQLite + PG; ruff clean; `export_openapi.py --check`. Web: tsc, eslint, build; vitest 31/31; real-backend e2e 51/51 (new: help/report/contacts, locale follows account to a 2nd device, alphabet default + switch + cross-alphabet search; axe on /help, /account).
Commit: this entry's commit.

## S22 — Top-bar language switch, no-remount fix, Uzbek in the 2026 alphabet (2026-10-23)
Done: (1) owner: "o'zbek tili yangilandi, qaytadan yozib chiq" — law of 2026-10-21 (in force 2027-04-22): sh→ş, ch→ç, o‘→ö, g‘→ğ, ng = n+g, tutuq ʼ. Converted all 304 `uz.ts` values with a placeholder/plural-safe script, plus UI label `Özbekça`, `index.html`, test/e2e expectations. (2) Added `i18n/LanguageSwitch.tsx` (UZ|RU|EN, 44px targets) in the top bar; Settings picker stays. (3) Removed `LanguageBoundary` remount (it wiped typed form text): `App` calls `useLang()`, `ApiError.message` is lazy.
Not done / OUT OF SCOPE: `design-prototype/`, `marketing/ad-video` and docs still use the old spelling; Intl month names come from CLDR (no sh/ch in uz months, so no visible effect); backend/user content is not converted.
Next: native review of the converted Uzbek (loanwords like `Şopping`, `çat`, proper nouns) and of ru/en; update the prototype/video copy if the owner wants it.
Evidence (PASS): tsc, eslint, `npm run build`; vitest 27/27 (new: typed input survives a switch); real-backend e2e 48/48 (new: phone typed on /login survives header RU/UZ switch).
Commit: this entry's commit.

## S21 — apps/web multilingual: uz (default) / ru / en (2026-10-23)
Done: owner asked "loyihani ko'p tillik qil". Added `apps/web/src/i18n/` (no new dependency): `uz.ts` = source of truth, `ru.ts`/`en.ts` typed `Record<Key,string>` (tsc fails on a missing key), `t(key, params)` with `{name}` and ICU-lite `{n, plural, one {…} few {…} other {…}}` (Intl.PluralRules), `LanguageBoundary` (remounts the tree below Router/Auth/Toasts on change), `LanguagePicker` in `/settings` (next to the theme picker; not in the top bar), `<html lang>`/title/meta follow the language. ru/en are lazy chunks; uz stays in the main bundle. Every page, the admin console, error messages (by `code`), status/role/service labels, money (`so‘m`/`сум`/`UZS`, `,` decimal in ru) and dates (per-locale Intl, still Asia/Tashkent) are migrated (~600 keys). Default stays **Uzbek, no browser auto-detect** (product language; e2e relies on it). Choice stored in `localStorage['yondo.lang']`.
Not done / OUT OF SCOPE: `design-prototype/` (mock prototype, own build) and `marketing/ad-video` untouched; backend messages are not localized (client maps `code`); user-written text (bios, interests, review notes) is shown as written; native `datetime-local` pickers follow the browser locale. RU/EN copy was written by me, **not native-reviewed**; "Companion" = "компаньон" (matches the promo script).
Next: native review of ru/en strings (`i18n/ru.ts`, `en.ts`); decide whether to add a compact language switch to the top bar or Login (owner rule so far: switchers live in Settings only).
Evidence (PASS): `npm run typecheck`, `npm run lint`; `npm test` 26/26 (18 old + 8 new: key parity ru/en vs uz, placeholder parity, plural forms, switching, formats); `npm run build` (no >500 kB warning); `npm run e2e` against the real FastAPI app on SQLite 48/48 (45 old unchanged in uz + new: uz→ru→en→uz persists on reload, `<html lang>`, Russian API-backed error + verified badge, axe A/AA in ru and en). Chromium sweep of design-prototype not run (not touched).
Note: supersedes S20's "apps/web has no RU locale" — the RU promo cut can now use the real Russian UI (`localStorage['yondo.lang']='ru'`) instead of capture-time `ru-dict.json`; marketing pipeline left untouched here.
Commit: this entry's commit.

## S20 — Promo video: no subtitles, Russian app screens in the RU cut (2026-10-23)
Done: owner: (1) remove subtitles, (2) RU version must show the app fully in Russian. Subtitles disabled in `page.tpl.html`; per-language screen sets; `capture.mjs` APP_LANG=ru swaps visible text via `ru-dict.json` (+ "<price> dan" → "от <price>", dates dd.mm.yyyy, `--lang=ru-RU`), restores after each shot; long headlines auto-fit to 2 lines.
Evidence (PASS): RU day + night captures 20 + 20 shots; `untranslated.json` leftovers only Yondo / Magic City / IDs; stills v/h checked (no subtitles, Russian UI).
Not done: `apps/web` has no RU locale (NOT IMPLEMENTED in the app; the video uses capture-time translation).
Commit: this entry's commit.

## S19 — Promo video: owner voices + apps/web screens (2026-10-22)
Done: owner supplied `yondo-ovozlar.zip` (uz-01..07, ru-01..07; 24 kHz mono 16-bit; the separate ru zip is byte-identical) → timeline from real durations (uz 44.9 s, ru 40.5 s). Owner: "replace only the in-app screens, keep everything else" → screens now from `apps/web` (real FastAPI on SQLite + labelled doubles) via `capture.mjs`, themes `yondo` / `yondo-tun`. Fixes: booking time is a round daytime slot (server_video seeds day+2 09:00–16:00 Tashkent; capture books 12:00 / 14:00); price chip back to 150 000 (apps/web Kofe price).
Evidence (PASS): 20 + 20 screens captured; contact sheets checked (no DEMO, verified badges hidden); stills v/h checked (taps land on "Bron qilish"); 4 renders produced in this session (see final message for durations/LUFS).
Not done: app formats dates as "2026 M10 24" in headless Chromium (Intl uz fallback; app behaviour, not changed); voices/videos not committed (size/owner audio).
Commit: this entry's commit.

## S18 — Promo video: line-art illustrations per line (2026-10-22)
Done: owner asked to illustrate each spoken line with pictures. `marketing/ad-video/page.tpl.html` gained a `#scene` layer (skyline → map+route → lonely figure + dashed "?" silhouette; faint skyline in line 2; public square in line 6; evening skyline at the end) and chip icons. Owner asked why there is no voice: voicelab.uz files were never supplied to this session (site blocked from sandbox).
Evidence (PASS): stills checked in 9:16 and 16:9 (overlaps with text fixed); 4 files rendered: uz/ru × 9:16 (1080×1920) / 16:9 (1920×1080), 41.33 s / 40.16 s, all ebur128 I = -14.4 LUFS; delivered to owner in chat (not committed: size).
Not done / BLOCKED: voice-over (needs 14 wav from owner).
Next: owner voices → `$AD/voice/`, re-run build_timeline → build_page → render ×4 → audio → mux.
Commit: this entry's commit.

## S17 — Promo video pipeline imported, draft rendered without voices (2026-10-22)
Done: owner uploaded `yondo-ad-video-skriptlar.zip` (scripts from a cloud session whose push was blocked; `apps/web` and voices are NOT in this repo). Added `marketing/ad-video/` with: `capture_proto.mjs` (screens from design-prototype, DEMO/verified hidden, avatars/status recoloured to ink/paper/carrot), draft mode in `build_timeline.py`/`audio.py` (missing voice → text-estimated timing, music+SFX only), `AD` env var in all scripts, outlined `wordmark.svgfrag`, price chip 150 000 → 110 000 (matches captured screen). README section "Alternative".
Evidence (PASS): 16 light + 2 dark screens captured; contact sheets checked visually (no DEMO text, palette OK); stills v/h checked; `yondo-reklama-uz-9x16.mp4` 1080×1920 H.264+AAC 41.3 s, ebur128 I=-14.4 LUFS, peak -0.8 dB; other 3 formats rendered in the same session (see final message).
Not done / BLOCKED: owner voices (14 wav) not supplied → draft has no voice-over; admin screens replaced by booking-detail pending/accepted; tap marker positions tuned for apps/web, not re-tuned; videos not committed (size).
Next: owner sends `uz-01..07.wav`, `ru-01..07.wav` → put in `$AD/voice/`, re-run steps 2–6.
Commit: this entry's commit.

## S16 — Motion pass across screens/components (2026-10-22)
Done: owner asked for motion on every button/page (login, home, etc.), my choice. CSS-first, transform/opacity only, existing 150–400 ms tokens; added `--ease-spring` (tokens.css/json). Map in `design-system/components.md` (Motion map). JS edits are class/attr only (app.js welcome/login/roles `.up`; roles.js lists `.list.st`); no logic change.
Evidence (PASS): `node tests/run.js` 41/41; `SWEEP='[]' node tests/browser.js` 38/38 (F12 reduced-motion + 200/300/300 ms specs PASS); `AXE=1 SWEEP='[360,1440]' ONLY_SWEEP=1` 28/28. First sweep FAILED contrast on welcome (text measured mid-stagger at 500 ms) → stagger shortened to ≤460 ms, re-run PASS. Ad-hoc Chromium check: login shake, OTP enter, nav bar indicator, timeline ring, check pop then text (opacity 0→1) all applied; no page errors.
Not done: REALFONTS not used; no real-device/Safari check of motion; hover effects only verified by CSS, not interaction tests.
Next: unchanged priorities below.
Commit: this entry's commit.

## S15 — Yondo day/night themes, promo video, settings (2026-10-22)
Done: theme switch moved to `/settings`; official logo mark/favicon; slogan "Yondo doim yoningda"; themes `yondo` (day) and `yondo-tun` (night) restricted to the logo colours (ink, paper/white, carrot #E8501A); promo video pipeline in `marketing/ad-video/` (real app captures, synthesized music/SFX, owner's voicelab voices, uz/ru × 9:16/16:9); single-file screen gallery. CLAUDE.md §7 now logs owner decisions.
Not done: push (BLOCKED by the session permission classifier); real-device/screen-reader checks.
Next: owner revokes chat-pasted tokens; owner decides whether `yondo` becomes the default theme.
Evidence: web e2e 45/45 (axe A/AA in 5 themes), tsc/eslint/build clean, unit 18/18.
Commit: see `git log -1 -- docs/WORKLOG.md`.

## S14 — Real web app + secured admin console (apps/web) (2026-10-22)
Done: `apps/web` (React 19/TS/Vite, Uzbek-first, glass + motion, themes Gul/Jurnal/Stone) on the REAL FastAPI backend (no Supabase): discovery, profile, OTP login, bookings, favorites, account, companion studio, admin (dashboard, applications/content moderation, safety signals, users, bookings read-only, audit log). Backend: `GET /companions/admin/applications`, `GET /admin/audit-events`, audit rows in the same transaction for application/content decisions and safety acknowledgements, masked-phone users list, typed summary/bookings. OpenAPI regenerated; CI `web` job added. Details: `docs/web-and-admin.md`.
Not done: payments/chat/SOS creation/reviews/gift UI (NOT IMPLEMENTED, endpoints exist); studio activate/availability/withdraw not browser-tested; real-device, screen-reader, Firefox/WebKit not tested; photo bytes in e2e come from an in-memory storage double.
Next: owner bootstraps first admin by DB insert (see docs/web-and-admin.md); wire a real identity provider + SMS; owner revokes the exposed chat token.
Blockers: BLOCKED (push): no token in session; never use the old tokens.
Evidence: web unit 18/18, tsc/eslint/vite build clean; Chromium e2e 41/41 (real FastAPI on SQLite, 3 labelled doubles; axe A/AA in 3 themes); backend SQLite 204 passed + 8 skipped; PostgreSQL 16 full pytest 212 passed; ruff clean; openapi --check PASS.
Commit: see `git log -1 -- docs/WORKLOG.md`.

## S13 — S12 verified by execution (2026-10-20)
Done: before any change, HEAD == origin/design/prototype == d8ad0a6; 87015d8, 2bf4e73, d8ad0a6 present (logic.js 503 copy, run.js test, WORKLOG). Ran the S12 "Next" tests. No failures, so no source change.
Evidence (PASS):
- `NODE_PATH=<tools>/node_modules node design-prototype/tests/run.js` -> 41 passed, 0 failed, 41 total (incl. new unknown-HTTP-503 test).
- `cd design-prototype; NODE_PATH=<tools>/node_modules SWEEP='[]' node tests/browser.js` -> 38 passed, 0 failed, 38 total (F10 offline+retry, F10 loading skeleton, F9 vendor earnings 503 unavailable state, F11 keyboard, F12 reduced motion, no console errors).
Not done: browser sweep (ONLY_SWEEP) NOT run (copy-only change, no CSS/layout). REALFONTS not used; 38 vs documented 39 not investigated (UNVERIFIED). Generic-503 copy is covered by the node test only, not by a browser flow. CI result not read.
Design source: owner uploaded `grok-workspace.zip` (TanStack Router/TSX app; Gul/Jurnal/Stone palettes live in its `src/styles.css`). It is NOT in this repo. Polish plan awaits owner approval; no palette invented, no code written.
Next: owner approves design plan (and says where it should land); read CI for design/prototype; owner revokes the chat token.
Commit: this entry's commit (see `git log -1 -- docs/WORKLOG.md`).

## S12 — Generic HTTP 503 fallback copy (87015d8 / 2bf4e73)
Done: `logic.js` now gives unmapped HTTP 503 responses explicit temporary-unavailability copy; regression test added to `tests/run.js`. Existing mapped payment 503 errors retain their contract-specific copy.
Not done / BLOCKED: tests were not executed in this session; connected Desktop Commander devices were offline and GitHub file API does not provide a local test runtime. No CSS/theme changes: safe-area nav/CTA rules already exist in `components.css`; Gul/Jurnal/Stone tokens are not defined in current `tokens.css`, so their palettes were not invented.
Next: run `node design-prototype/tests/run.js`, then the browser sweep because UI-facing error copy changed; inspect CI result.
Evidence: source + regression test committed on `design/prototype`; execution evidence pending.

### S11 — Time-boxed push permission recorded
Done: owner granted repeated use (no re-asking) of the 2026-10-20 token until 2026-10-27 for push + read-only API; documented in CLAUDE.md §5 without the token.
Next: owner sets the token's own expiry to 7 days and revokes it on 2026-10-27; afterwards use env-based auth.

### S10 — Push completed (`88b410a`)
Done: owner supplied a one-off token; pushed `design/prototype` via a per-command header (token never stored); verified remote == local without credentials; CLAUDE.md §5 now documents the owner-supplied-token exception.
Not done: CI fix-ups (see snapshot for the read-out); token revocation is the owner's action. Evidence: `git ls-remote --heads origin design/prototype` = local HEAD.

### S9 — CLAUDE.md + WORKLOG (`c643b03`)
Done: created `CLAUDE.md` (credit-saving rules, commands, product rules, git/push policy, session protocol) and this worklog. Owner granted standing permission to push without asking (merge/force/deploy still need explicit instruction).
Not done: push (BLOCKED, no auth). Evidence: files exist; no secrets (scanned). Commit: see `git log -1 -- CLAUDE.md`.

### S8 — Decisions D1–D5 + backend audit (`dbc9113`)
Done: fee policy unconfigured by default (503), integer tiyin/BigInt money, availability containment (backend already did it), "Maxsus kunlar", user-id vs profile-id reports (prototype stopped sending profile ids), mock aligned with real backend, 50 real-backend tests, OpenAPI overlay (proposal only), staging readiness doc, audit report.
Not done: staging/real devices/CI/push (BLOCKED); delivery-fee schema & mapping (backend work).
Evidence: `design-prototype/reports/test-report.md`, `reports/backend-audit.md`.

### S7 — Backend decisions round 1 + push (`065741f`, pushed)
Done: report target = user id and cancellation/refund = undefined decisions applied to copy/docs; F7b test. Push succeeded once with a user-supplied token (token now compromised/revoked: never reuse).

### S6 — Iteration 5, component library, companion/vendor flows, 6 screens, real-browser tests (`f9a6331`)
Done: component library + gallery, companion and vendor flows to the contract, six standalone screens, Chromium harness (overflow, touch, clipping, measured contrast, occlusion, axe), 11 defects found/fixed, PostgreSQL 16 validation (200/200).
Key corrections found: payment only after `accepted`; gift+booking checkout always 503; backend error envelope is flat.

### S1–S5 — Audit, brand, tokens, first prototype, iterations 1–4
Done: repo audit; brand directions → logo (angled-Y, 4 themes); tokens + measured contrast; first prototype; iteration reports 1–4 and honest scoring (`design-prototype/reports/`).

## Template for a new entry (prepend above)
### S<n> — <title> (`<short sha>` or "uncommitted")
Done: <what changed, files>
Not done / BLOCKED: <what and why>
Next: <what the next developer should do first>
Evidence: <test command + counts, report path>
