// Pair one disposable Expo build with the Website in EXPO_PUBLIC_WEB_URL.
// Run again with both Web URL variables absent to exercise offline builds.
import assert from 'node:assert/strict';
import { demoNumber } from '../../web/e2e/login.mjs';
import { demoOrigin, failure, launchBrowser } from './browser.mjs';
import { codeSession } from './demo.mjs';

const origin = demoOrigin(process.env.MOBILE_URL);
const web = process.env.WEB_URL && demoOrigin(process.env.WEB_URL);
const browser = await launchBrowser();

async function check(role) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true });
  const pair = role && await codeSession(origin, demoNumber(role), {
    username: 'qa.' + role.toLowerCase(), password: crypto.randomUUID(),
  });
  const requests = [];
  const failures = [];
  await ctx.route('**/*', route => {
    const r = route.request();
    const url = new URL(r.url());
    if (![web, origin].includes(url.origin)) return route.abort();
    if (url.origin === web && r.isNavigationRequest()) {
      if (r.headers().authorization || url.search || url.hash) failures.push('unexpected credential or URL parameter');
      requests.push(url.pathname);
    }
    return route.continue();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  await page.addInitScript(tokens => {
    localStorage.setItem('yondo.locale', 'en');
    if (tokens) {
      sessionStorage.setItem('yondo.access', tokens.access_token);
      sessionStorage.setItem('yondo.refresh', tokens.refresh_token);
    }
  }, pair);
  await page.goto(origin);
  await page.getByRole('tab', { name: role ? 'Profile' : 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /^Settings\b/ }).click();
  await page.getByRole('heading', { name: 'Settings', exact: true }).waitFor();
  if (pair) await page.getByRole('button', { name: 'Sign out', exact: true }).waitFor();
  assert.equal(await page.getByText(/EXPO_PUBLIC/).count(), 0);
  for (const [name, path] of [[/^Terms of use/, '/terms'], [/^Privacy policy/, '/privacy'], [/^Companion studio/, '/studio']]) {
    const link = page.getByRole('link', { name });
    if (!web || (path === '/studio' && role !== 'MADINA')) {
      assert.equal(await link.count(), 0);
      continue;
    }
    const [popup] = await Promise.all([ctx.waitForEvent('page', { timeout: 15000 }), link.click()]);
    await popup.waitForLoadState();
    assert.equal(requests.pop(), path);
    assert.equal(await popup.evaluate(() => window.opener === null && !sessionStorage.getItem('yondo.access') &&
      !sessionStorage.getItem('yondo.refresh')), true);
    if (path === '/studio') {
      // The new browser has its own session. Opening a link must never bypass the role guard.
      await popup.waitForURL(u => u.origin === web && u.pathname === '/login', { timeout: 15000 });
    } else {
      assert.equal(popup.url(), web + path);
      await popup.getByRole('heading', { level: 1 }).first().waitFor();
    }
    await popup.close();
  }
  assert.equal(failures.length, 0);
  await ctx.close();
  console.log('PASS', role || 'guest', web ? 'configured links' : 'unconfigured links');
}

try {
  for (const role of [null, 'CUSTOMER', 'MADINA']) await check(role);
} catch (error) {
  console.error('FAIL', failure(error));
  process.exitCode = 1;
} finally {
  await browser.close();
}
