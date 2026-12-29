# Yondo web (`apps/web`)

React 19 + TypeScript + Vite single-page app: the public experience (discovery, companion
profiles, sign-in, bookings, account, companion studio) **and** the administrator console under
`/admin`. It talks only to the real FastAPI backend (`apps/api`) through `/api/v1`; there is no
mock data and no second backend.

## Run

```bash
# terminal 1 — API (see docs/development.md)
cd apps/api && alembic upgrade head && uvicorn yondo_api.main:app --reload
# terminal 2
cd apps/web && npm ci && npm run dev        # http://localhost:5173
```

`vite.config.ts` proxies `/api` to `YONDO_API_ORIGIN` (default `http://127.0.0.1:8000`), so the
browser is always same-origin and **no CORS relaxation is required**. In production route `/api`
to the API on the same origin with your reverse proxy.

## Scripts

| script | what it does |
| --- | --- |
| `npm run gen:api` | regenerates `src/api/schema.d.ts` from `docs/openapi-v1.json` (CI fails if stale) |
| `npm run lint` / `typecheck` / `test` / `build` | quality gates |
| `npm run e2e` | Playwright (Chromium) against the **real FastAPI app** on SQLite — see `e2e/server.py` |
| `npm run e2e:payment` | Two DEMO accounts, test-only refusal, retry and settlement on a disposable local API |
| `npm run e2e:audit` | Masked day and night screenshots at 360×800 and 1440×900 with one isolated DEMO database per combination |
| `npm run e2e:filters` | Discovery filters at four viewport sizes, both themes, both Uzbek spellings, Russian and English. Checks keyboard access, contrast and the filtered API result |
| `npm run e2e:push` | Native Firefox subscription, encrypted delivery with the site closed and unsubscribe through a loopback-only test relay |

Run `npm run build` first. Set `YONDO_PY` to the API virtual environment's Python and
`CHROME` to the Chromium executable. For example, in PowerShell set
`$env:YONDO_PY = '..\api\.venv\Scripts\python.exe'`. For the push test install
Firefox with `npx playwright-core install firefox`. It needs a graphical session
able to show desktop notifications. On Linux CI, an isolated Xvfb display with
a private D-Bus session and a notification daemon such as dunst works.

The Firefox profile and SQLite database are temporary. The local relay passes the
API's encrypted body to Firefox without decrypting it. The test reads the exact
private-safe message and booking link from Firefox's notification list. This check
does not contact or certify delivery through a public push service.

Use `npm run e2e:audit -- yondo-tun 360` for one combination. The full run also checks
customer and companion account boundaries, keyboard focus, DEMO retry and cancellation,
meeting progress, admin queues and page overflow. Each directory contains a manifest of
viewport measurements and failed steps. Captures go to the ignored `e2e/shots` directory
or an explicit `YONDO_AUDIT_DIR`. Keep evidence private and inspect it before sharing.

## Design system

Glass surfaces (`.glass`, `.glass-bar`) over a slowly drifting colour field; three owner-approved
themes (**Gul**, **Jurnal**, **Stone**) are CSS custom properties on `[data-theme]`. Motion uses
the `motion` library (spring dialogs, shared-layout nav/filter pills, scroll reveals, counters,
cursor spotlight, pointer parallax) and honours `prefers-reduced-motion` globally
(`<MotionConfig reducedMotion="user">` + a CSS fallback).

**Opening animation** (owner rule: the user must not feel they are waiting, and the app must not make them wait on
purpose). It is part of `index.html` (markup, CSS, two small inline scripts), so it is on screen from the first paint,
while the app's code and first data load; `src/ui/Intro.tsx` then drives it and lets it leave as soon as the first
screen is ready (`introReady()`: the home page calls it when its first list request settles; pictures and secondary
data are not waited for).
- Mode, chosen by `index.html` before the first paint (`<html data-intro>`): only at `/`; first visit = the full piece
  (the symbol grows from its nodes, the wordmark slides out, the slogan; about 2.5 s, then a slow pulse for as long as
  the app is still loading); later visits = the finished mark with the pulse; `prefers-reduced-motion` = one still
  frame, once; deep links = nothing.
- Leaving: the mark flies onto the header logo. Ready early = at once (a first visit waits only for the mark to form,
  0.7 s); not ready after 6 s = it leaves anyway and the page shows its own loading state; a tap or Escape = it leaves.
  There is no skip button.
- No connection: once the app runs, the page shows its own "no connection" message with retry. If the app's code never
  arrives, `index.html` shows that message and a retry button itself (script error, `offline`, or 12 s without the
  app); its two texts are written in from the dictionaries by `vite.config.ts` (`src/i18n/introText.ts`).
- State: `src/lib/firstRun.ts` (`localStorage['yondo.intro.v1']`, a flag only; bump the version there **and in
  `index.html`** to show the full piece again; a unit test keeps the two in step). `localStorage['yondo.intro.off'] = '1'`
  switches it off (the e2e harness sets it for every context except the opening-animation steps).
- The inline scripts would need a hash or nonce if a Content-Security-Policy is added later (there is none today).

## Languages (uz / ru / en)

The UI is Uzbek (Latin) by default and also available in Russian and English. Choose it in **Settings**
(stored in `localStorage['yondo.lang']`; there is deliberately no browser-language auto-detect).

* `src/i18n/uz.ts` is the source of truth; `ru.ts` and `en.ts` are typed `Record<Key, string>`, so `tsc`
  fails if a key is missing. Russian and English are lazy chunks.
* Use `t('area.key', { name })` (`{name}` interpolation; `{n, plural, one {# x} few {# y} other {# z}}` for
  counts). Never hard-code UI text, and never branch on translated text — error messages are looked up by the
  backend's stable error `code` (`err.<code>`), status/role/service labels by their codes (`lib/labels.ts`).
* Changing language re-renders in place (`App` calls `useLang()`; no remount), so typed form text, dialogs and
  the OTP step survive; `ApiError.message` is a lazy getter. The switch is `UZ | RU | EN` in the top bar
  (`i18n/LanguageSwitch.tsx`) plus the full-name picker in Settings.
* Uzbek has **two alphabets**: `uz.ts` is written in the **2026 alphabet** (law signed 2026-10-21, in force
  2027-04-22: `sh→ş ch→ç o‘→ö g‘→ğ`, `ng` = n+g, tutuq `ʼ` U+02BC) — write new `uz.ts` text that way. The
  **1995 alphabet** (o‘ g‘ sh ch) is derived from it by `toUz1995()` (one-to-one; verified to reproduce the old
  dictionary exactly). Settings → “Özbek alifbosi” chooses (`localStorage['yondo.uzAlphabet']`); the default is
  1995 before 2027-04-22 and 2026 from that day (`defaultUzAlphabet`). Unit tests pin 2026 in `test-setup.ts`.
* Signed in, the choice is also saved on the account (`PUT /auth/profile {ui_locale}`: `uz-Latn-1995`,
  `uz-Latn-2026`, `ru`, `en`) and applied on the user's other devices (`AuthContext`).
* Discovery search and the city filter match both alphabets on the server (`discovery/textfold.py`). `lib/format.ts` formats money/dates per language
  (dates stay in Asia/Tashkent).
* User-written text (bios, interests, notes) and backend messages are not translated.

## Profile, settings, help

* **Profile** (`/account`): header card, a menu (Bookings, Favorites, Companion studio, Help and safety, Settings),
  personal data, roles, sign out.
* **Settings** (`/settings`): language + Uzbek alphabet, appearance, account, privacy & safety, about (version).
* **Help and safety** (`/help`, also signed out; linked from the page footer): call 112, how to report, *my
  reports* (`GET /safety/reports`), trusted contacts (stored only — the app notifies nobody), FAQ, support status,
  closed-beta feedback (only if `GET /beta/me` succeeds).
* **Report a problem** on each booking (`ReportDialog`) sends only `booking_id`; the server derives the other
  participant, so a customer never needs a companion's user id.
* **Support** (in Help): in-app request form + "my requests" with replies; admins answer in `/admin/support`
  (audited). No e-mail or phone by owner decision.
* **Account deletion** (Profile → "Hisobni o‘chirish", linked from Settings): request with explicit confirmation →
  profile hidden, new bookings refused, cancellable → erased/de-identified by the scheduled job (`python -m yondo_api.jobs`, `infra/jobs/`) within 30 days
  (`/admin/deletions` shows requests and can run the job). Refused while bookings are open.
* **Legal**: `/terms` and `/privacy` render `src/legal/*.md` (owner drafts); an unticked consent box on login and a
  consent gate record the accepted version (`src/legal/versions.ts` = `account/legal.py`).
* **SOS** (`ui/Sos.tsx`): header button for signed-in users, also in Help and on confirmed/active bookings. The dialog
  is the confirmation step; 112 and trusted contacts are reached through the phone's own `tel:`/`sms:` links;
  location is read only after a tap and only goes into the SMS text; the moderator signal
  (`POST /safety/bookings/{id}/sos`) is offered only for an active meeting and never claims help was sent.
* **Block via booking**: "Bloklash" on each booking (`PUT/DELETE /safety/bookings/{id}/block`, state from
  `GET /safety/blocked-bookings`); new bookings between the two are refused, existing ones stay.
* Bookings that were never confirmed and whose start passed show as **expired** (slot released).
* Dialogs render through a portal (the glass top bar's `backdrop-filter` would otherwise clip them).
* **Booking detail** (`/bookings/:id`): payment (only when `accepted`; stable `Idempotency-Key` per booking;
  503 shown as "unavailable", never "declined"; never shown as paid unless the server says so), meeting
  (check-in → start → finish, server-enforced), chat (light polling, system events labelled), review (after
  `completed`), report and SOS.
* **Notifications** (`/notifications`, badge in the Profile menu): list, open booking, mark all read.
* Not available yet: reporting a profile without a booking; realtime chat socket (polling is used).

## Photos, likes, filters, cards (owner, 2026-11-14; `docs/product-decisions.md` §8)

* **Profil → Rasmlarim** (`ui/MyPhotos.tsx`, `/user-photos/me`): up to 6 photos; JPEG/PNG/WebP up to 10 MB are
  checked before sending (`lib/photos.ts`, the API's own limits), server refusals are shown by error `code`;
  the first photo is the main one ("Asosiy qiliş", ← / → reorder with rollback); delete with a confirmation.
  A customer reads who can see them (companions they sent a booking request to, moderators; never in search);
  a companion is pointed to the studio, where the public card photos live (`/companions/me/photos`).
* **"Yoqdi"** (`LikeButton` in `pages/companionParts.tsx`): public thumbs-up count on cards and profiles, separate
  from the private heart / Sevimlilar. Optimistic toggle with rollback; signed-out visitors see the count only.
  Discovery and profiles send the token when signed in, so `liked_by_me` is known.
* **Kaşf**: a "Filtrlar" sheet (category, minimum stars, sort, city, language, max price; nothing is fetched until
  "Natijalarni körsatiş"), a sort select (`default | rating | meetings | likes`, the API's values), chips for the
  active filters and "Hammasini tozalaş". Stars only come from reviews of completed meetings; without them the card
  says "Hali baho yöq". URL updates start from the live URL (React Router commits in a transition).
* **Kartoçkalar** (`?view=cards`, `pages/CardDeck.tsx`): one card at a time (photo, name, city, categories, stars,
  meetings, likes, price) and two actions only: "Saqlaş" (favourite) and "Keyingisi" (skip, client-side). No
  dislike, no match, no swipe. Keyboard: → / N next, S save. Reduced motion: fade only.
* Not built: customer photos inside a companion's booking view (`/user-photos/bookings/{booking_id}` exists on the
  server); a minimum-meetings / minimum-likes *filter* (the API offers these only as sort orders).

## Security notes

* Roles in the UI are a convenience only. Every privileged endpoint authorizes on the server
  (`Admin` dependency) and every consequential admin action is written to `admin_audit_events`
  in the same transaction as the decision.
* Access/refresh tokens are kept in `sessionStorage` (cleared with the tab) and sent as bearer
  headers; nothing privileged is bundled. Admin code is a separate lazy chunk.
* Error text shown to people is chosen from the stable error `code`
  (`src/lib/messages.ts`), never from server message text.

See `docs/web-and-admin.md` for the verified feature matrix and known gaps.
