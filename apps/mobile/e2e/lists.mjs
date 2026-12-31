// Same isolated Expo Web server as smoke.mjs. Use a real seeded account and
// detail page. Simulate 51-row responses and a failed read without creating
// dozens of live records. No delivery, billing or real account data.
import assert from 'node:assert/strict';
import { demoNumber } from '../../web/e2e/login.mjs';
import { demoOrigin, failure, launchBrowser } from './browser.mjs';
import { codeSession } from './demo.mjs';

const origin = demoOrigin(process.env.MOBILE_URL);
const pair = await codeSession(origin, demoNumber('CUSTOMER'), {
  username: 'qa.lists', password: crypto.randomUUID(),
});
const browser = await launchBrowser();
const page = await browser.newPage({ viewport: { width: 360, height: 800 }, hasTouch: true });
page.setDefaultTimeout(15000);
const button = name => page.getByRole('button', { name, exact: true });
const tab = name => page.getByRole('tab', { name, exact: true }).click();
const exact = text => page.getByText(text, { exact: true });
const issues = [];
page.on('pageerror', () => issues.push('exception'));
const list = Array.from({ length: 51 }, (_, index) => ({
  id: crypto.randomUUID(), booking_id: null, gift_order_id: crypto.randomUUID(),
  kind: 'unpublished_internal_kind', details: {}, created_at: new Date().toISOString(),
  read_at: index < 50 ? new Date().toISOString() : null,
}));
let failed = 0;
let total = 0;
let markAttempts = 0;
let allAttempts = 0;
let deckLoads = 0;
let initialDiscoveryRequests = 0;
let release;
const held = new Promise(resolve => { release = resolve; });
let finishRead;
const delayedRead = new Promise(resolve => { finishRead = resolve; });
async function check(label, run) {
  total++;
  try {
    await run();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.equal(issues.length, 0);
    console.log('PASS', label);
  } catch (e) {
    failed++;
    console.log('FAIL', label, failure(e));
  }
}
try {
  await page.addInitScript(({ access_token, refresh_token }) => {
    localStorage.setItem('yondo.locale', 'en');
    sessionStorage.setItem('yondo.access', access_token);
    sessionStorage.setItem('yondo.refresh', refresh_token);
  }, pair);
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const path = url.pathname;
    const start = Number(url.searchParams.get('offset'));
    const limit = Number(url.searchParams.get('limit'));
    const range = rows => route.fulfill({ json: rows.slice(start, start + limit) });
    if (path.endsWith('/discovery/companions') && url.searchParams.get('q') === 'Madina') {
      if (start && ++deckLoads === 1) return route.fulfill({ status: 503, json: {} });
      const data = await (await route.fetch()).json();
      return route.fulfill({ json: { ...data, has_more: !start } });
    }
    if (path.endsWith('/discovery/companions') && !url.searchParams.get('q')) {
      if (!start && ++initialDiscoveryRequests === 1) {
        return route.fulfill({ status: 503, json: {} });
      }
      const response = await route.fetch({ url: origin + path });
      const data = await response.json();
      if (start) {
        await held;
        return route.fulfill({ json: { ...data, items: [{ ...data.items[0], id: crypto.randomUUID(), display_name: 'Stale result' }], has_more: false } }).catch(() => {});
      }
      return route.fulfill({ json: { ...data, has_more: true } });
    }
    if (path.endsWith('/bookings')) {
      const [booking] = await (await route.fetch({ url: origin + path })).json();
      const rows = Array.from({ length: 50 }, (_, i) => ({
        ...booking, id: crypto.randomUUID(), meeting_place: 'DEMO row ' + (i + 1),
      }));
      return range([...rows, { ...booking, meeting_place: 'DEMO row 51' }]);
    }
    if (path.endsWith('/notifications/unread-count')) {
      return route.fulfill({ json: { unread_count: list.filter(n => !n.read_at).length } });
    }
    if (path.endsWith('/notifications')) return range(list);
    if (path.endsWith('/notifications/read-all')) {
      allAttempts++;
      await delayedRead;
      list.forEach(n => { n.read_at = new Date().toISOString(); });
      return route.fulfill({ status: 204 });
    }
    if (path.endsWith('/notifications/' + list[50].id + '/read')) {
      if (++markAttempts === 1) return route.abort();
      list[50].read_at = new Date().toISOString();
      return route.fulfill({ json: list[50] });
    }
    return route.continue();
  });
  await page.goto(origin);
  await check('initial discovery 503 shows a retry and recovers the real list', async () => {
    const retry = button('Try again');
    await retry.waitFor();
    await page.waitForLoadState('networkidle');
    assert.equal(initialDiscoveryRequests, 1);
    await retry.click();
    await page.getByText(/^DEMO Madina(?:,|$)/).first().waitFor();
    await retry.waitFor({ state: 'detached' });
    assert.equal(initialDiscoveryRequests, 2);
  });
  await check('an older page cannot reappear after changing a discovery search', async () => {
    const fetching = page.waitForRequest(r => r.url().includes('/discovery/companions?') && /offset=[1-9]/.test(r.url()));
    await button('Show more').click();
    await fetching;
    await page.getByLabel('Search by name or description').fill('Madina');
    await button('Search').click();
    await page.getByText(/^DEMO Jasur(?:,|$)/).first().waitFor({ state: 'detached' });
    await page.getByText(/^DEMO Madina(?:,|$)/).first().waitFor();
    release();
    await page.waitForLoadState('networkidle');
    assert.equal(await page.getByText(/^Stale result/).count(), 0);
  });
  await check('a failed automatic card fetch waits for manual retry', async () => {
    await page.getByRole('radio', { name: 'Cards', exact: true }).click();
    await page.waitForLoadState('networkidle');
    await button('Try again').waitFor({ timeout: 4000 });
    assert.equal(deckLoads, 1);
    await button('Try again').click();
    await button('Try again').waitFor({ state: 'detached' });
    await page.waitForLoadState('networkidle');
    assert.equal(deckLoads, 2);
  });
  await check('booking 51 opens a real detail and Back restores the last page', async () => {
    await tab('Bookings');
    await exact('DEMO row 50').waitFor();
    assert.equal(await exact('DEMO row 51').count(), 0);
    await button('Next →').click();
    await exact('DEMO row 51').click();
    await exact('Booking details').waitFor();
    await button('Back').click();
    await exact('DEMO row 51').waitFor();
    assert.equal(await button('Next →').isEnabled(), false);
    await button('← Previous').click();
    await exact('DEMO row 1').waitFor();
  });
  await check('older gift notice, neutral label, failure, retry and immediate count', async () => {
    await tab('Profile');
    await button('Settings').click();
    await page.getByRole('button', { name: /^Notifications\. 1 new/ }).click();
    await button('Mark all as read').waitFor();
    await exact('New notification').first().waitFor();
    assert.equal(await exact('New notification').count(), 50);
    assert.equal(await exact('unpublished_internal_kind').count(), 0);
    await button('Next →').click();
    await button('Mark as read').click();
    await exact('Could not mark the notification as read. Try again.').waitFor();
    await button('Mark as read').click();
    await button('Mark as read').waitFor({ state: 'detached' });
    await button('Mark all as read').waitFor({ state: 'detached' });
    assert.equal(markAttempts, 2);
    await button('Back').click();
    await page.getByRole('button', { name: /^Notifications\./ }).waitFor();
    assert.equal(await exact('1 new').count(), 0);
  });
  await check('a slow mark-all updates the page the reader moved to', async () => {
    list[50].read_at = null;
    await page.getByRole('button', { name: /^Notifications\./ }).click();
    const started = page.waitForRequest(r => r.url().endsWith('/notifications/read-all'));
    await button('Mark all as read').click();
    await started;
    await button('Next →').click();
    await exact('51–51').waitFor();
    await button('Mark as read').waitFor();
    finishRead();
    await button('Mark all as read').waitFor({ state: 'detached' });
    await exact('51–51').waitFor();
    assert.equal(await exact('New notification').count(), 1);
    assert.equal(await button('Mark as read').count(), 0);
    assert.equal(allAttempts, 1);
    assert.ok(list.every(n => !!n.read_at));
  });
} finally {
  release();
  finishRead();
  await browser.close();
}
console.log((total - failed) + '/' + total + ' passed');
if (failed) process.exitCode = 1;
