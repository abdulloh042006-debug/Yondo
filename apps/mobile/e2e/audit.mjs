// Expo Web, a fresh local DEMO seed and the test simulator. No real phones,
// payments, notifications or SOS. Keep masked captures in private storage.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { demoNumber } from '../../web/e2e/login.mjs';
import { demoOrigin, failure, launchBrowser, maskPrivate } from './browser.mjs';
import { codeSession } from './demo.mjs';
import { receipt } from './receipt.mjs';

const origin = demoOrigin(process.env.MOBILE_URL);
const out = process.env.YONDO_AUDIT_DIR ?? fileURLToPath(new URL('./.tmp/review', import.meta.url));
const browser = await launchBrowser();
const records = { yondo: [], 'yondo-tun': [] };
const issues = [];
const button = (p, name) => p.getByRole('button', { name, exact: true });
const text = (p, value) => p.getByText(value, { exact: true }).first();
const tab = (p, name) => p.getByRole('tab', { name, exact: true }).click();
async function open(role, lang = 'en') {
  const pair = role && await codeSession(origin, demoNumber(role), {
    username: 'qa.' + role.toLowerCase(), password: crypto.randomUUID(),
  });
  const page = await browser.newPage({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 1,
    isMobile: true, hasTouch: true, reducedMotion: 'reduce', colorScheme: 'light' });
  page.setDefaultTimeout(12000);
  page.on('pageerror', () => issues.push('page'));
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || /\/sos$/.test(url.pathname)) {
      issues.push('unexpected request');
      return route.abort();
    }
    return route.continue();
  });
  await page.addInitScript(({ token, language }) => {
    localStorage.setItem('yondo.locale', language);
    if (token) {
      sessionStorage.setItem('yondo.access', token.access_token);
      sessionStorage.setItem('yondo.refresh', token.refresh_token);
    }
  }, { token: pair, language: lang });
  await page.goto(origin);
  await page.getByText(/^DEMO (Madina|Jasur)(,|$)/).first().waitFor();
  return page;
}
async function capture(page, name, ready) {
  if (ready) await ready.waitFor();
  await page.getByRole('progressbar').first().waitFor({ state: 'hidden' });
  for (const [theme, colorScheme, bg] of [['yondo', 'light', 'rgb(245, 242, 236)'], ['yondo-tun', 'dark', 'rgb(17, 17, 17)']]) {
    await page.emulateMedia({ colorScheme });
    await page.waitForFunction(color => Array.from(document.querySelectorAll('#root div')).some(el =>
      el.clientHeight >= innerHeight && getComputedStyle(el).backgroundColor === color), bg);
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const { overflow, leak, cardBottom, dockTop } = await page.evaluate(() => {
      const bodyText = document.body.innerText;
      const card = document.querySelector('[role="button"][aria-label*="DEMO"]');
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        leak: /\b[0-9a-f]{8}-[0-9a-f-]{27}\b|demo-[a-f0-9]{32}|1995-05-15/i.test(bodyText),
        cardBottom: card && Math.round(card.getBoundingClientRect().bottom),
        dockTop: Math.round(document.querySelector('[role=tab]')?.getBoundingClientRect().top) || null,
      };
    });
    if (name.startsWith('public-discovery-')) assert.ok(cardBottom && cardBottom < dockTop);
    assert.equal(leak, false);
    assert.equal(overflow, 0);
    assert.equal(issues.length, 0);
    const dir = join(out, theme + '-360');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const file = name + '.png';
    const png = await page.screenshot({ animations: 'disabled', ...await maskPrivate(page) });
    writeFileSync(join(dir, file), png, { mode: 0o600 });
    records[theme].push({ file, theme, width: 360, height: 800, overflow, cardBottom, dockTop,
      sha256: createHash('sha256').update(png).digest('hex') });
    writeFileSync(join(dir, 'manifest.json'), JSON.stringify({ records: records[theme] }, null, 2), { mode: 0o600 });
  }
  console.log('PASS', name);
}
async function publicViews() {
  for (const locale of ['uz', 'ru', 'en']) {
    const p = await open(null, locale);
    await capture(p, 'public-discovery-' + locale);
    if (locale !== 'en') { await p.close(); continue; }
    await button(p, 'Coffee').click();
    await button(p, 'Filters (1)').click();
    const sheet = p.getByRole('dialog', { name: 'Filters' });
    const price = sheet.getByLabel('Maximum price (UZS)');
    await price.fill('1.234');
    assert.equal(await button(sheet, 'Show results').isEnabled(), false);
    await price.fill('200 000');
    await capture(p, 'public-filters', sheet);
    const search = p.waitForRequest(r => r.url().includes('price_max_minor=20000000') && r.url().includes('service_code=coffee'));
    await button(sheet, 'Show results').click();
    await search;
    await button(p, 'Filters (2)').waitFor();
    await button(p, 'Clear all').click();
    await p.getByLabel('Search by name or description').fill('noresultsxx');
    await button(p, 'Search').click();
    await capture(p, 'public-empty', text(p, 'No matching companions found'));
    await button(p, 'Clear filters').click();
    await p.getByRole('radio', { name: 'Cards', exact: true }).click();
    await capture(p, 'public-deck', p.getByText(/^1 of \d+/).first());
    await p.getByRole('radio', { name: 'List', exact: true }).click();
    await button(p, 'Open the profile of DEMO Madina').click();
    await capture(p, 'public-profile', text(p, 'Services and prices'));
    await tab(p, 'Sign in');
    await capture(p, 'public-login', p.getByLabel('Username or phone number'));
    await p.close();
  }
}
async function profile(p) {
  const updates = [];
  p.on('request', r => {
    if (r.method() === 'PUT' && r.url().endsWith('/auth/profile')) updates.push(r.postDataJSON());
  });
  await tab(p, 'Favourites');
  await capture(p, 'customer-empty', text(p, 'No favourites yet'));
  await tab(p, 'Discover');
  await button(p, 'Add DEMO Madina to favourites').click();
  await p.getByText(/Added to favourites/i).first().waitFor();
  await tab(p, 'Favourites');
  await capture(p, 'customer-favourites', button(p, 'Open the profile of DEMO Madina'));
  await p.getByText(/Added to favourites/i).first().waitFor({ state: 'hidden' });
  await tab(p, 'Profile');
  await capture(p, 'customer-profile', button(p, 'Edit'));
  const city = p.getByLabel('City', { exact: true });
  await button(p, 'Edit').click();
  const saved = await city.inputValue();
  await city.fill('Temporary');
  await button(p, 'Cancel').click();
  await button(p, 'Edit').click();
  assert.equal(await city.inputValue(), saved);
  assert.equal(updates.length, 0);
  await city.fill('Buxoro');
  await capture(p, 'customer-edit', city);
  await button(p, 'Save').click();
  await text(p, 'Profile saved.').waitFor();
  await button(p, 'Edit').click();
  assert.equal(await city.inputValue(), 'Buxoro');
  assert.equal(updates.length, 1);
  assert.deepEqual(Object.keys(updates[0]).sort(), ['city', 'gender']);
  await button(p, 'Cancel').click();
  await button(p, 'Settings').click();
  await capture(p, 'customer-settings', button(p, 'Sign out'));
  assert.equal(await p.getByText(/EXPO_PUBLIC/).count(), 0);
  for (const [label, kind] of [['Language. English', 'language'], ['Theme. Same as the device', 'theme']]) {
    const opener = button(p, label);
    await opener.focus();
    await p.keyboard.press('Enter');
    const dialog = p.getByRole('dialog', { name: label.split('.')[0], exact: true });
    await capture(p, 'customer-' + kind, dialog);
    assert.equal(await p.getByRole('dialog').count(), 1);
    for (const key of ['Tab', 'Shift+Tab', 'Shift+Tab', 'Tab']) {
      await p.keyboard.press(key);
      assert.ok(await dialog.evaluate(el => el.contains(document.activeElement)));
    }
    await p.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await opener.evaluate(el => el === document.activeElement));
  }
  await p.getByRole('button', { name: /^Notifications\./ }).click();
  await capture(p, 'customer-inbox', text(p, 'Notifications'));
  await button(p, 'Back').click();
  await p.getByRole('button', { name: /^Help and safety\./ }).click();
  await capture(p, 'customer-help', button(p, 'Call 112'));
  await button(p, 'SOS: open the emergency window').click();
  const modal = p.getByRole('dialog', { name: 'SOS — emergency' });
  await capture(p, 'customer-sos', modal);
  await button(modal, 'Close').click();
  await button(p, 'Back').click();
}
try {
  const paymentsOnly = process.env.MOBILE_RECEIPT_ONLY === '1';
  if (!paymentsOnly) await publicViews();
  const p = await open('CUSTOMER');
  if (!paymentsOnly) await profile(p);
  await receipt(p, await open('MADINA'), capture);
  console.log('PASS', records.yondo.length, 'paired screens');
} catch (error) {
  console.error('FAIL', failure(error));
  process.exitCode = 1;
} finally {
  await browser.close();
}
