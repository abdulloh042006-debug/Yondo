/**
 * Screen recording of the Expo Web build (390×844) opening tabs and Settings,
 * signed out and signed in. A row that opens the web app really opens it (a new browser tab); the recording then
 * shows a 2-second preview of the page that opened, labelled with its address.
 *
 *   (servers as in e2e/parity.mjs)  WEB=http://127.0.0.1:8777 MOBILE=http://127.0.0.1:8776 OUT=<dir> node apps/mobile/e2e/walkthrough.mjs
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { demoOrigin, failure, launchBrowser, maskPrivate, restrictCapture } from './browser.mjs';
import { reviewSession } from './demo.mjs';

const MOBILE = demoOrigin(process.env.MOBILE ?? 'http://127.0.0.1:8776');
const WEB = demoOrigin(process.env.WEB ?? 'http://127.0.0.1:8777');
const OUT = process.env.OUT ?? fileURLToPath(new URL('./.tmp/walkthrough', import.meta.url));
mkdirSync(OUT, { recursive: true, mode: 0o700 });
const pair = await reviewSession(MOBILE);
const browser = await launchBrowser();
const ctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  hasTouch: true,
  recordVideo: { dir: OUT, size: { width: 390, height: 844 } },
});
await restrictCapture(ctx, MOBILE, WEB);
await ctx.addInitScript(() => {
  localStorage.setItem('yondo.theme', 'yondo');
  localStorage.setItem('yondo.locale', 'uz-Latn-1995');
  localStorage.setItem('yondo.uzAlphabet', '1995');
  // Keep the recording private even for the disposable account.
  new MutationObserver(() => {
    for (const el of document.querySelectorAll('body *:not(script):not(style)')) {
      const text = Array.from(el.childNodes).filter(n => n.nodeType === Node.TEXT_NODE).map(n => n.nodeValue).join('');
      if (el.matches('input:not([type=checkbox]), textarea, .mono') || /\+998|\bqa\.|\b\d{6,}\b|[\da-f]{8}-[\da-f-]{27}/i.test(text)) {
        el.style.visibility = 'hidden';
      }
    }
  }).observe(document, { childList: true, characterData: true, subtree: true });
});
const page = await ctx.newPage();
const pause = (ms = 1200) => page.waitForTimeout(ms);
const tab = async (name) => {
  await page.getByRole('tab', { name, exact: true }).click();
  await pause();
};
const scroll = async (y) => {
  await page.mouse.move(195, 420);
  await page.mouse.wheel(0, y);
  await pause(900);
};
async function caption(text, ms = 1600) {
  await page.evaluate((t) => {
    const d = document.createElement('div');
    d.id = '__cap';
    d.textContent = t;
    Object.assign(d.style, { position: 'fixed', left: '12px', right: '12px', top: '96px', zIndex: 99999, padding: '10px 14px', borderRadius: '14px', background: '#111111', color: '#F5F2EC', font: '600 15px system-ui', textAlign: 'center', border: '2px solid #E8501A' });
    document.body.appendChild(d);
  }, text);
  await pause(ms);
  await page.evaluate(() => document.getElementById('__cap')?.remove());
}
/** Tap a "Veb-ilovada ochiladi" row: the web page opens in a new tab; show its screenshot for 2 s. */
async function webRow(name) {
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name }).click()]);
  await popup.waitForLoadState('load');
  await popup.waitForTimeout(1500);
  const address = new URL(popup.url());
  if (address.origin !== WEB || address.pathname !== '/terms') throw new Error('Unexpected document target');
  const shot = (await popup.screenshot({ type: 'jpeg', quality: 70, ...await maskPrivate(popup) })).toString('base64');
  const url = address.pathname;
  await popup.close();
  await page.evaluate(([b64, u]) => {
    const d = document.createElement('div');
    d.id = '__web';
    Object.assign(d.style, { position: 'fixed', inset: '0', zIndex: 99998, background: '#111111' });
    d.innerHTML = `<div style="position:absolute;left:0;right:0;top:0;padding:8px;font:600 14px system-ui;color:#F5F2EC;text-align:center;background:#111">${u} sahifasi ochildi</div><img src="data:image/jpeg;base64,${b64}" style="position:absolute;top:34px;left:16px;width:358px;border-radius:12px">`;
    document.body.appendChild(d);
  }, [shot, url]);
  await pause(2200);
  await page.evaluate(() => document.getElementById('__web')?.remove());
  await pause(400);
}

async function run() {
  await page.goto(MOBILE);
  await page.getByText(/Madina/).first().waitFor({ timeout: 20000 });
  await caption('Hisobga kirishdan oldin · Kashf · Kirish');
  await scroll(700);
  await scroll(-700);
  await tab('Kirish');
  await page.getByRole('button', { name: /^Sozlamalar/ }).click();
  await pause();
  await page.getByRole('button', { name: 'Orqaga' }).click();
  await pause(800);

  // The actual sign-in forms are exercised by smoke.mjs. Never record the OTP.
  await page.evaluate(p => {
    sessionStorage.setItem('yondo.access', p.access_token);
    sessionStorage.setItem('yondo.refresh', p.refresh_token);
  }, pair);
  await page.reload();
  await page.getByRole('tab', { name: 'Profil', exact: true }).waitFor({ timeout: 15000 });
  await pause(800);
  await caption('Kashf · Sevimlilar · Bronlar · Profil');

  await page.getByRole('button', { name: /Madina.*profilini/ }).first().click();
  await pause(1500);
  await page.getByRole('button', { name: /sevimlilarga qo/ }).first().click();
  await pause(1500);
  await scroll(600);
  await page.getByRole('button', { name: 'Orqaga' }).first().scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: 'Orqaga' }).first().click();
  await pause();
  await tab('Sevimlilar');
  await tab('Bronlar');
  await tab('Profil');
  await caption('Profildagi shaxsiy ma’lumotlarni tahrirlash');
  await page.getByRole('button', { name: 'Tahrirlash', exact: true }).click();
  await pause();
  await page.getByRole('button', { name: 'Bekor qilish', exact: true }).click();
  await pause(800);
  await page.getByRole('button', { name: 'Sozlamalar', exact: true }).click();
  await pause();
  await caption('Ilova va hisob sozlamalari');
  await page.getByRole('button', { name: /^Bildirishnomalar\./ }).click();
  await pause(1500);
  await page.getByRole('button', { name: 'Orqaga' }).click();
  await pause(800);
  await scroll(700);
  await page.getByRole('button', { name: /^Yordam va xavfsizlik\./ }).click();
  await pause(1200);
  await scroll(500);
  await scroll(700);
  await page.getByRole('button', { name: 'Yondo nima?' }).click();
  await pause(1200);
  await scroll(900);
  await scroll(-2400);
  await page.getByRole('button', { name: 'Orqaga' }).click();
  await pause(800);
  await page.getByRole('button', { name: /^Mavzu\./ }).click();
  await page.getByRole('radio', { name: 'Yondo tungi', exact: true }).click();
  await pause(1500);
  await page.getByRole('button', { name: 'Mavzu. Yondo tungi', exact: true }).click();
  await page.getByRole('radio', { name: 'Yondo kunduzgi', exact: true }).click();
  await page.getByRole('button', { name: 'Mavzu. Yondo kunduzgi', exact: true }).waitFor();
  await pause(900);
  await scroll(900);
  await scroll(900);
  if (await page.getByRole('link', { name: /^Foydalanish shartlari/ }).count()) {
    await webRow(/^Foydalanish shartlari/);
  } else if (process.env.WEB) {
    throw new Error('Expected a document link in a configured build');
  }
  await scroll(-600);
  await page.getByRole('button', { name: 'Chiqish', exact: true }).click();
  await pause(1500);
  await page.getByRole('tab', { name: 'Kirish', exact: true }).waitFor();
  await caption('Hisobdan chiqildi');
}

try {
  await run();
  console.log('PASS walkthrough');
} catch (error) {
  console.error('FAIL', failure(error));
  process.exitCode = 1;
} finally {
  await ctx.close();
  await browser.close();
}
