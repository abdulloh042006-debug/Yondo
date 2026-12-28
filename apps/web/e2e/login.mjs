import { readFileSync } from 'node:fs';

// Read only public seed constants from the checked-in fixture. Never use a local account.
export function demoNumber(role) {
  const seed = readFileSync(new URL('../../../infra/deploy/demo/demo_app.py', import.meta.url), 'utf8');
  const numbers = new Map([...seed.matchAll(/^(WELL_KNOWN_ADMIN|CUSTOMER|MADINA|JASUR|SEVARA|VENDOR) = '(\+\d+)'$/gm)]
    .map(([, key, number]) => [key, number]));
  if (!numbers.has(role)) throw new Error('Missing DEMO account');
  return numbers.get(role);
}

// Exercise the same phone, consent, code and credential screens as a new visitor.
export function demoLogin(web) {
  /** Kirish opens on username/phone + password (2026-11-15); the code path is one tap away. */
  async function toCodeLogin(page, label = 'Telegram orqali kod bilan kiriş') {
    await page.goto(`${web}/login`);
    await page.getByRole('button', { name: label }).click();
  }
  /** Every DEMO account starts without a password; the e2e user sets one the way a person would. */
  const e2ePassword = (phone) => `e2e pass ${phone.slice(-4)}`;
  const e2eUsername = (phone) => `e2e${phone.slice(-9)}`; // all 9 digits: two DEMO numbers share their last 4
  async function finishSetup(page, phone) {
    const me = await page.evaluate(async () => (await fetch('/api/v1/auth/me', { headers: { Authorization: `Bearer ${sessionStorage.getItem('yondo.access')}` } })).json());
    if (!me.password_setup_required) return;
    await page.getByRole('heading', { name: 'Login va parol yarating', level: 1 }).waitFor();
    await page.waitForTimeout(600); // the page transition after sign-in replaces the first copy of the form
    await page.getByLabel('Login', { exact: true }).fill(e2eUsername(phone));
    await page.getByLabel('Yangi parol').fill(e2ePassword(phone));
    await page.getByLabel('Parolni takrorlang').fill(e2ePassword(phone));
    // 18+ (owner, 2026-11-19): asked only when the account has no date yet (seeded DEMO accounts have one).
    if (await page.getByLabel('Tuğilgan sana').count()) await page.getByLabel('Tuğilgan sana').fill('1995-05-15');
    await page.getByRole('button', { name: 'Saqlaş va davom etiş' }).click();
    await page.getByRole('heading', { name: 'Login va parol yarating' }).waitFor({ state: 'detached' });
  }

  async function otpLogin(page, phone, { setup = true } = {}) {
    await toCodeLogin(page);
    await page.getByLabel('Telefon raqami').fill(phone);
    await page.locator('.consent input').check(); // explicit consent to the terms + privacy policy
    await page.getByRole('button', { name: 'Kod yuboriş' }).click();
    const code = (await page.locator('b.mono').first().innerText()).trim();
    await page.getByLabel('Tasdiqlaş kodi').fill(code);
    await page.getByRole('button', { name: 'Kiriş', exact: true }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));
    if (setup) await finishSetup(page, phone);
  }

  return { toCodeLogin, finishSetup, otpLogin, e2ePassword, e2eUsername };
}
