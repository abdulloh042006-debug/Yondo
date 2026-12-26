# Recovery backup evidence, 2026-12-27

These are historical test records, not tests rerun for the backup commit. The 24 December cumulative patch is superseded by the 26 December cumulative patch included in this branch. Original archives remain separate. Do not interpret the historical 200/200 or 13/13 result as a fresh test of the later patch. No production deployment, merge, Android test, or live push delivery is implied.

# Yondo Web/Admin test hisoboti — 24-dekabr 2026, 22:02 (Toshkent)
## Aniq nomzod
GitHub recovery SHA 6e6da369d3c5e1a340c61a87db7fb10bf2614f93. Lokal patch SHA-256 483b0e3a8df55953af6e10c75b6a4fc97dc173ef6bc39221ba9fa0c11f8763af; remote’ga yuborilmagan.
## 23-dekabr, 21:57
Users va Deletions responsive tasdiqlash: 8/8 (ikki yo‘nalish, ikkala mavzu, 360×800 va 1440×900), 24 PNG (22 noyob). Tugmalar ko‘rindi, dialoglar bekor qilindi, hech qanday Admin yozuvchi so‘rov yuborilmadi.
Dalil: ZIP va manifest (private evidence retained separately).
Bu fayl 24-dekabr kundalik hisobotida topilmagan edi; yangi sinov emas, mavjud dalil.
## 24-dekabr, 22:01
Applications reject, Safety review va Support inline composer: 12/12 (uch yo‘nalish, ikkala mavzu, 360×800 va 1440×900), 48 noyob PNG. Ariza va shikoyat: 7 belgida bloklangan, 8 belgida yoqilgan; bekor qilingan. Yordam: 1 belgida bloklangan, 2 belgida yoqilgan; matn tozalangan. Avval/keyin uchala test API ro‘yxati bir xil; Admin yozuvchi urinishlar va konsol xatolari 0.
Dalil: ZIP, manifest va skript (private evidence retained separately).
## Qolgan holat
Remote CI Web 197/197 va API 578 passed/12 skipped; lokal kumulyativ Web 200/200; native PostgreSQL 13/13. Oldingi 30/1 browser natijasi yakuniy emas. Ushbu ikki tor vizual sinov 8/8 va 12/12 alohida; eski 278 kadr inventariga qo‘shib hisoblanmaydi. Push (permission/subscription/delivery) va qolgan vizual holatlar ochiq. Issue #60 yopilgani tasdiqlanmagan. Android eng oxirida. Production o‘zgarmagan.


# Yondo: PostgreSQL tekshiruvi

22-dekabr 2026, taxminan 17:57 Toshkent vaqti.

- Mahalliy PostgreSQL **16.16**: **13/13 o‘tdi**, 0 xato, 0 o‘tkazilgan.
- Shu ro‘yxatdagi 12 ta PostgreSQL sinovi SQLite’da har biri kutilganidek o‘tkazildi; 13-sinov yangi o‘chirish navbati regressiyasi.
- Yangi, faqat loopback orqali ochilgan sinov bazasi: 29 migratsiya, yakuniy versiya `20261216_0029`. Alembic sxema tekshiruvida farq chiqmadi. Sinov yakunida server to‘xtatildi.
- Asos: `6e6da369d3c5e1a340c61a87db7fb10bf2614f93`. Mahalliy jamlangan tuzatish SHA-256: `483b0e3a8df55953af6e10c75b6a4fc97dc173ef6bc39221ba9fa0c11f8763af`.
- Bu GitHub CI yoki jonli muhit sinovi emas. Android sinovlari boshlanmagan; Telegram va to‘lov holatlari test yordamchilari bilan, haqiqiy xizmatga yuborilmasdan bajarilgan.

| Test | Eski recovery CI PostgreSQL tanlovida | SQLite | Mahalliy PostgreSQL |
|---|---|---|---|
| `tests/companions/test_audit_regressions.py::test_native_concurrent_decision_and_mutation` | Yo‘q | O‘tkazildi | O‘tdi (0.88 s) |
| `tests/companions/test_audit_regressions.py::test_native_concurrent_photo_uploads` | Yo‘q | O‘tkazildi | O‘tdi (0.84 s) |
| `tests/companions/test_audit_regressions.py::test_native_image_worker_concurrency_is_bounded` | Yo‘q | O‘tkazildi | O‘tdi (1.02 s) |
| `tests/companions/test_audit_regressions.py::test_native_concurrent_uploads_respect_retained_limit` | Yo‘q | O‘tkazildi | O‘tdi (0.82 s) |
| `tests/test_telegram_bot.py::test_concurrent_duplicate_completions_send_one_code` | Yo‘q | O‘tkazildi | O‘tdi (0.20 s) |
| `tests/test_password_login.py::test_two_registrations_racing_for_one_username` | Yo‘q | O‘tkazildi | O‘tdi (0.50 s) |
| `tests/test_telegram_gateway.py::test_concurrent_first_requests_for_one_phone_send_exactly_one_code` | Yo‘q | O‘tkazildi | O‘tdi (0.40 s) |
| `tests/companions/test_constraints.py::test_postgres_exclusion_constraint_enforces_direct_inserts` | Bor | O‘tkazildi | O‘tdi (0.53 s) |
| `tests/companions/test_constraints.py::test_postgres_concurrent_inserts_cannot_overlap` | Bor | O‘tkazildi | O‘tdi (0.47 s) |
| `tests/companions/test_payments.py::test_postgres_concurrent_duplicate_payment_webhooks_are_idempotent` | Bor | O‘tkazildi | O‘tdi (1.23 s) |
| `tests/companions/test_manual_gifts_click_test.py::test_postgres_two_buyers_cannot_reserve_the_same_last_stock` | Bor | O‘tkazildi | O‘tdi (1.41 s) |
| `tests/companions/test_manual_gifts_click_test.py::test_postgres_repeated_same_customer_checkout_creates_only_one_order` | Bor | O‘tkazildi | O‘tdi (1.03 s) |
| `tests/companions/test_account_lifecycle.py::test_admin_deletions_lists_old_pending_separately_from_history` | Yangi sinov | Alohida sinovda o‘tdi | O‘tdi (2.02 s) |


# Yondo: Web/Admin va Studio sinovlari — 26-dekabr 2026


## 26-dekabr 21:57 UZT: yangi brauzer dalili — 10/10
- Aynan yangi candidate (base va patch quyida): Chromium 158.0.8127.0, 360×800, kunduz/tun, pointer va klaviatura. 25-dekabrda xato bo‘lgan ssenariylar endi **8/8** o‘tdi: 125000 UZS, tavsif, 90 daqiqa, ikkala vaqt saqlandi. Klaviatura focus/wrap saqlandi.
- Qo‘shimcha **2/2 kechikkan Save** browser sinovi, mock HTTP: xizmat A so‘rovi kutayotganida 10 conflict control bloklangan, tabdan qaytganda ham. A javobidan keyin B draft 135000 saqlandi, B yuborilmadi. Availability 503’dan keyin vaqtlar va xato matni saqlandi, explicit retry mock 201 orqali tozalandi.
- 3 mock write intercept, kutilmagan Studio mutation 0, backend ro‘yxatlari o‘zgarmadi, pageerror 0. 23 PNG (19 noyob), manifest va skript.
- Yondo-2026-12-26-Studio-browser-evidence.zip (private evidence retained separately) — 10/10 browser evidence, asl 25-dekabr xatosidan alohida.
- Ariza/profil tab-switch, push va umumiy Web suite qayta sinovi hali qolgan; real server yozuvi va jonli muhit bu mock testlarda sinalmagan.

## 26-dekabr: mahalliy Studio tuzatishi
- Recovery base `6e6da369d3c5e1a340c61a87db7fb10bf2614f93`, yangi mahalliy patch SHA-256 `d7b532a200e97e84716935a47229f063c71292642cf627a95e51fe8855f49c07`. Eski patch ustiga yana qo‘llamang.
- Services narxi, tavsifi va muddati hamda Availability boshlanish/tugash vaqtlari tab almashtirganda yo‘qolmasligi uchun in-visit draftlar ko‘tarildi. Explicit Save/Add shart; muvaffaqiyatda va Cancel’da draft tozalanadi, hisob identifikatori o‘zgarganda ajratiladi.
- Kechikkan Save javobi boshqa qiymatlarni o‘chirib yubormasligi uchun so‘rov kutishda tegishli maydon va konfliktli tugmalar bloklanadi; muvaffaqiyatsizlikda qiymatlar saqlanadi.
- RED: 4 yangi regressiya testlari avval o‘tmadi. GREEN: Studio 7/7, build passed; source lint (eski vaqtinchalik audit harnesslarini istisno qilib) xatosiz.
- **To‘liq Web 203/204**: bitta o‘zgartirilmagan likesAndCards testi query timeout bilan o‘tmadi. Shu fayl alohida 11/11. 204/204 yoki yakuniy umumiy foiz deb talqin qilinmasin.
- Yondo-2026-12-26-Studio-draft-fix.zip (private evidence retained separately) — cumulative patch, RED/GREEN, build/lint/full/recheck loglari.

## 25-dekabr: xato dalili
- Mobil 360×800, kunduz/tun va pointer/klaviatura: 8/8 ssenariyda saqlanmagan xizmat yoki vaqt yo‘qolishi qayta hosil qilindi. Server ro‘yxatlari o‘zgarmadi.
- Yondo-2026-12-25-Studio-draft-loss-evidence.zip (private evidence retained separately) — 16 PNG, manifest, kontakt varaq. Bu o'tgan testlar emas, xato dalili.

## Avvalgi alohida baseline
- GitHub recovery SHA `6e6da36`: [CI run 50631087954](https://github.com/abdulloh042006-debug/Yondo/actions/runs/50631087954), 5/5, Web 197/197, API 578 passed / 12 skipped. Bu mahalliy yangi patch uchun GitHub natijasi emas.
- Avvalgi mahalliy patch: Web 200/200, PostgreSQL 13/13, Admin 20/20 responsive. 24-dekabr hisobot (private evidence retained separately).
- Live/demo o‘zgartirilmadi. Push delivery va qolgan visual audit ochiq; Android oxirida.

## Backup privacy adjustment
The newly added account deletion queue regression is preserved in a separate test module without copying unrelated pre-existing phone-number fixtures. Its function AST matches the original. The original patch and raw evidence remain separately retained; historical test results predate this packaging change.

## Backup packaging privacy
Existing literal login phone examples in three translation files were changed to the format-only placeholder +998 XX XXX XX XX; the actual new UI translations are preserved. No phone fixture or real contact data is added. This is not a fresh test result.
