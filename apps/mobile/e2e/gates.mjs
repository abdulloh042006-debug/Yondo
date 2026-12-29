// Serve a fresh Expo Web build with e2e/server.py --temporary, as for smoke.mjs.
// The server owns setup, consent and session state. Two historical account shapes
// and a broken response are simulated explicitly to test fail-closed rendering.
import assert from 'node:assert/strict';
import { demoNumber } from '../../web/e2e/login.mjs';
import { demoOrigin, failure, launchBrowser } from './browser.mjs';
import { codeSession } from './demo.mjs';

const origin = demoOrigin(process.env.MOBILE_URL);
const ready = await codeSession(origin, demoNumber('CUSTOMER'), {
  username: 'qa.gates', password: crypto.randomUUID(),
});
const setup = await codeSession(origin, demoNumber('MADINA'));
const required = await codeSession(origin, demoNumber('JASUR'), { username: 'qa.waiting', password: crypto.randomUUID() }, false);
const browser = await launchBrowser();
const button = (p, name) => p.getByRole('button', { name, exact: true });
let tested = 0;
let failures = 0;

async function check(name, pair, options = {}) {
  tested++;
  const page = await browser.newPage({ viewport: { width: 360, height: 800 }, hasTouch: true });
  page.setDefaultTimeout(20000);
  const blocked = [];
  const statuses = [];
  page.on('response', r => {
    if (/\/(auth\/me|account\/consents)$/.test(r.url())) statuses.push(r.status());
  });
  const errors = [];
  let resume;
  const held = new Promise(resolve => { resume = resolve; });
  page.on('pageerror', () => errors.push('runtime'));
  try {
    await page.addInitScript(({ access_token, refresh_token }) => {
      localStorage.setItem('yondo.locale', 'en');
      sessionStorage.setItem('yondo.access', access_token);
      sessionStorage.setItem('yondo.refresh', refresh_token);
    }, pair);
    await page.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== origin) return route.abort();
      const path = url.pathname;
      if (req.method() === 'POST') blocked.push('unexpected write');
      if (path.startsWith('/api/v1/')) {
        if (/\/(push\/|notifications\/|discovery\/)/.test(path)) blocked.push('protected request');
        if (options.locked && /\/(safety|bookings)\b/.test(path)) blocked.push('locked account request');
        if (options.hold && path.endsWith(options.hold)) {
          await held;
          return route.abort().catch(() => {});
        }
        if (options.me && path.endsWith('/auth/me')) {
          const response = await route.fetch();
          return route.fulfill({ response, json: { ...await response.json(), ...options.me } });
        }
        if (options.invalid && path.endsWith('/account/consents')) return route.fulfill({ json: {} });
      }
      return route.continue();
    });
    const pending = options.hold && page.waitForRequest(r => r.url().endsWith(options.hold));
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    if (pending) await pending;
    if (options.heading) await page.getByRole('heading', { name: options.heading, exact: true }).waitFor();
    if (options.invalid) await button(page, 'Try again').waitFor();
    const help = button(page, options.restricted ? 'Write to support' : 'Help and safety');
    await help.waitFor();
    assert.equal(await page.getByRole('tab').count(), 0, 'dock leaked through a gate');
    assert.equal(await page.getByRole('dialog').count(), 0, 'push offer must not obscure a gate');
    assert.equal(await page.getByText('DEMO Madina').count(), 0);
    await help.click();
    await button(page, 'Call 112').waitFor();
    if (options.restricted) await page.getByRole('heading', { name: 'Support', exact: true }).waitFor();
    await button(page, 'SOS: open the emergency window').click();
    const modal = page.getByRole('dialog', { name: 'SOS — emergency' });
    await modal.waitFor();
    await button(modal, 'Close').click();
    await modal.waitFor({ state: 'hidden' });
    await button(page, 'Back').click();
    await help.waitFor();
    assert.equal(await page.getByRole('tab').count(), 0);
    assert.equal(errors.length, 0);
    assert.equal(blocked.length, 0);
    console.log('PASS', name);
  } catch (error) {
    failures++;
    console.log('FAIL', name, failure(error), 'status', statuses.join(','), 'client errors', errors.length);
  } finally {
    resume();
    await page.close();
  }
}
try {
  await check('restoring session', ready, { hold: '/auth/me' });
  await check('waiting for consent', ready, { hold: '/account/consents' });
  await check('malformed consent', ready, { invalid: true });
  await check('required consent', required, { heading: 'Please accept the documents' });
  await check('password setup', setup, { locked: true, heading: 'Create a username and password' });
  await check('legacy birth date', ready, { locked: true, heading: 'Enter your date of birth', me: { date_of_birth: null } });
  await check('age restricted', ready, { heading: 'Yondo is for 18+', me: { age_restricted: true, date_of_birth: null }, locked: true, restricted: true });
} finally {
  await browser.close();
}
console.log((tested - failures) + '/' + tested + ' passed');
if (failures) process.exitCode = 1;
