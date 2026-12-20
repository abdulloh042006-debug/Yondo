# Yondo — Web/Admin recovery and audit (2026-12-20)

Scope: isolated branch `codex/recovery-web-admin-audit-2026-12-20` based on main
`a279e48ed68483f5b7a74d20a49535140046ae36`. No production deployment,
merge to main, production data changes, or Android device tests.

## Recovery and evidence

- Two connected Windows devices were offline, so the preserved Library ZIP
  patches were used rather than reading or deleting laptop files.
- Verified archive checksums, applied 15 patches (11 web, 2 release checks,
  1 vendor logo cleanup and 1 photo limit change). Recovered tree
  `82d2e2e5aa03aef2bef91249062d86ddaaa83e35` matches the uploaded commit
  `cbac22ce5e176cb82e5dc6a230d21e6232e34e78`.
- Eight archived screenshot ZIPs contained 278 valid PNG files (276 distinct
  SHA-256 hashes), desktop 158 and responsive web 120. A contact-sheet overview
  covered all 278 frames: 70 admin, 24 password, 184 other web. These are
  historical demo/seeded/synthetic captures; not current-commit proof.
- [Archive inventory](2026-12-20-archived-screenshots.csv) records every PNG's
  archive path, dimensions and digest. No screenshot binaries or secrets
  published in this public repository; confirm redaction before publishing.
- Archived coverage is not the same as completion of issue #60: fresh captures
  of the final branch in both themes and sizes and visual retest still needed.

## Findings and work

| Finding in archived screenshots | Change | Verification |
| --- | --- | --- |
| 360px admin tables split IDs/codes into single-letter lines | Labelled, focusable horizontally scrolling table region and non-wrapping codes in bookings, audit, payments, deletion and users | Unit test and Web checks; fresh visual retest pending |
| Generic 503 panel repeats heading in body | Separate localized retry guidance while preserving specific API error messages | Regression unit test; fresh visual retest pending |
| Unread notification heading cut to an ellipsis at 360px | Scoped small-screen layout places the bulk action under the heading | Web checks; fresh visual retest pending |
| Uzbek booking cancel dialog has the same label on dismiss and confirm | Explicit “Bronni bekor qiliş” confirmation label | Web checks; fresh visual retest pending |

## Checks

- Recovery commit GitHub CI run [181](https://github.com/abdulloh042006-debug/Yondo/actions/runs/50630683801): all five jobs passed (API, Web, PostgreSQL, demo image smoke, mobile typecheck/bundle). Mobile build check does not mean Android device testing.
- Second commit `d3a482c263df20a68f00490516f6f098da8eaff2`: identical local and remote tree `7c962de4764564a5a96e858986d425ed3ec3f9d5`.
- Local Web: 197/197 tests, 36 test files, lint and typecheck passed after the four changes; production build passed after first two.
- Local API: ruff and OpenAPI contract passed. Full pytest 577 passed, 12 skipped, one environment-dependent failure due to a host SOCKS proxy without socksio. Rerun of S3 suite with proxy variables removed: 13/13 passed including the failed test. This is not a single clean full-suite invocation.
- Browser: installed a standalone Chromium in the temporary environment because the configured browser binary was missing. E2E started against local demo API and build after the first two changes; initial flows pass, full result pending at time of audit.
- Do not call these findings visually closed until re-capture and comparison.

## Next

Finish local Web E2E, verify the latest fixes and both themes at 360/1440 px,
record fresh screenshots and remaining issue #60 items, and complete the closed
beta readiness checks (ROADMAP Phase 20) before Phase 21 launch.
Android device tests remain last. No live deploy without owner approval.
