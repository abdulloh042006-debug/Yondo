# Yondo — Designer Pro alohida sinov nusxasi

Asos: e29ac6de5a661eab3f090eeccab085f46ed22876 (codex/yondo-integration-review-2026-12-27).
Bu nusxa asosiy GitHub repoga push/merge qilinmagan va jonli saytga deploy qilinmagan.
Original Yondo brendi, login, bron, to'lov, profil, Admin, tarjimalar va API kontraktlari saqlangan. Yangi alohida designer-pro.css, UI toast timer cleanup (unmount), regression-test va real DEMO preview test skripti qo'shilgan. Androidga tegilmagan.

## Lokal xavfsiz sinov

Python 3.12+ va Node 22+ kerak. Faqat ushbu nusxada, haqiqiy .env yoki production credential qo'shmasdan:

```bash
python3 -m venv apps/api/.venv
apps/api/.venv/bin/pip install -e 'apps/api[dev]'
cd apps/web
npm ci
npm run build
YONDO_WEB_DIST="$PWD/dist" ../api/.venv/bin/python e2e/server.py 5179 --temporary --simulator
```

Brauzer: http://127.0.0.1:5179. DEMO SQLite vaqtinchalik, OTP va to'lov simulatori, haqiqiy akkaunt/pul yo'q.
To'xtatish: Ctrl+C. Port band bo'lsa boshqa bo'sh loopback port tanlang.
Alohida xavfsiz E2E: `YONDO_PY=../api/.venv/bin/python CHROME=/path/to/chromium npm run e2e`.
Barcha eski testlar saqlangan; qo'shimcha toast-cleanup.test.tsx va designer-pro-preview.mjs bor.
Mobile Android APK va jonli hosting ushbu eksperiment doirasiga kirmaydi.

2026-12-30: Designer Pro Glass v3 — oldingi ranglar o'zgarmadi. Shaffof materiallar, blur, refleks rim, reduced-transparency fallback va 360px kartani dock ustida joylashtirish. e2e/designer-glass-check.mjs sinov skripti.
Tayyor ZIPdagi apps/web/dist — Glass v3 final build. Maxsus glass sinov: `DESIGNER_DIST=dist YONDO_PY=../api/.venv/bin/python CHROME=/path/to/chromium node e2e/designer-glass-check.mjs`. Glassning CSS alpha va blur qiymatlari, palitra, focus, mobil CTA, reduced motion/transparency va WCAG2 A/AA tekshiruvlari real DEMO muhitida ishlaydi. Qo'shimcha WCAG2.1 accessible-name mismatch oldingi untouched discovery kartalarida ham borligi tekshirildi, alohida backlog.

## Yakuniy tekshiruv (2026-12-30, 10:41 UZT)

V3 shaffof kartalar, navigatsiya, admin bloklari va tasdiqlangan ranglarni saqlaydi; modal matni chalkashmasligi uchun dialog yuzasini asl talabga muvofiq shaffof bo'lmagan, atrofidagi overlayni blur qilib qoldiradi.

- V3: real lokal FastAPI DEMO E2E 83/83; maxsus glass/klaviatura/WCAG2 A-AA testlar 62/62; 12 yangi skrinshot, 0 capture xatosi; build va lint muvaffaqiyatli.
- V1: avvalgi keng vizual audit 444 ekran, 4 kombinatsiya, 0 audit failure. Bu V3ning 444 skrinshoti degani emas.
- Unit: so'nggi to'liq yakka worker 297/298, BookingChat kutish vaqti (Oldingi xabarlar) bilan muvaffaqiyatsiz. Keyingi o'zgartirilmagan 5 fayllik qayta tekshiruv (BookingChat, likesAndCards, BookingDetail, ChangePassword, toast cleanup) 26/26. Barcha 298 test kamida bir marta o'tgan, to'liq yakka ishga tushirishda 298/298 tasdiqlanmagan.
- Asosiy GitHub, live va Androidga tegilmagan; joriy Chrome sinovi DEMO brauzer, real telefon sinovi emas.
