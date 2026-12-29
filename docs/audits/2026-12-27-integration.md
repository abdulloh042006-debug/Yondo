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

## Scope

[Issue #60](https://github.com/abdulloh042006-debug/Yondo/issues/60) tracks the browser and visual work. Intermediate passes above establish individual fixes. They do not establish launch readiness or a completed hardware test.
