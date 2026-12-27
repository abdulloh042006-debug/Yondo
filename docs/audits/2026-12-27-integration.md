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

## Scope

[Issue #60](https://github.com/abdulloh042006-debug/Yondo/issues/60) tracks the browser and visual work. Intermediate passes above establish individual fixes. They do not establish launch readiness or a completed hardware test.
