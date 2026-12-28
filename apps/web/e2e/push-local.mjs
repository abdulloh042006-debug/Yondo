// Real Firefox PushManager and service worker + the production Web build and API.
// The only provider is a loopback test relay. No external push or account is used.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { firefox } from 'playwright-core';
import { demoLogin, demoNumber } from './login.mjs';
import { demoPage, localBrowser } from './local.mjs';

await localBrowser(async ({ web, browser, relay }) => {
  const url = new URL(web);
  assert.equal(url.hostname, '127.0.0.1');
  const loopbackOnly = (route) => new URL(route.request().url()).origin === web ? route.continue() : route.abort();
  const ctx = await firefox.launchPersistentContext('', {
    headless: false, // A notification backend is needed. Linux CI can use xvfb-run.
    locale: 'uz-UZ',
    firefoxUserPrefs: {
      // Only this new disposable profile connects to the loopback fixture.
      'dom.push.serverURL': `ws://127.0.0.1:${url.port}/_test/push`,
      'dom.push.testing.allowInsecureServerURL': true,
      'dom.push.enabled': true,
      'dom.push.connection.enabled': true,
    },
    viewport: { width: 360, height: 800 }, reducedMotion: 'reduce',
  });
  try {
    await ctx.route('**/*', loopbackOnly);
    const page = ctx.pages()[0];
    page.setDefaultTimeout(60000);
    await page.addInitScript(() => {
      localStorage.setItem('yondo.intro.off', '1');
      localStorage.setItem('yondo.uzAlphabet', '2026');
      localStorage.setItem('yondo.lang', 'uz');
    });
    const { otpLogin } = demoLogin(web);
    await otpLogin(page, demoNumber('CUSTOMER'));
    await ctx.grantPermissions(['notifications'], { origin: web });
    await page.goto(web + '/settings');
    const toggle = page.getByRole('switch', { name: 'Push bildirişnomalar' });
    await page.getByText(/Öçirilgan\. Yoqsangiz/).waitFor();
    const put = page.waitForResponse((r) => r.url().endsWith('/api/v1/push/devices') && r.request().method() === 'PUT');
    await toggle.click();
    assert.equal((await put).status(), 200);
    await page.getByText(/Yoqilgan: ilova yopiq/).waitFor();
    assert.equal(await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      return !!sub && new URL(sub.endpoint).hostname === 'push.test';
    }), true);
    console.log('PASS native Firefox subscription registered with the isolated API');
    // No Yondo page is open in the receiving browser when the companion accepts.
    await page.goto('about:blank');
    const companion = await demoPage(browser);
    await companion.route('**/*', loopbackOnly);
    await otpLogin(companion, demoNumber('MADINA'));
    await companion.goto(web + '/bookings');
    const card = companion.locator('article', { hasText: 'DEMO: Magic City kafesi' });
    await card.getByRole('link', { name: 'Batafsil' }).click();
    await companion.getByRole('button', { name: 'Qabul qiliş' }).click();
    const accepted = companion.waitForResponse((r) => r.url().endsWith('/accept') && r.request().method() === 'POST');
    const delivered = once(relay, 'ack', { signal: AbortSignal.timeout(60000) });
    const [result] = await Promise.all([
      accepted, delivered,
      companion.getByRole('dialog').getByRole('button', { name: 'Qabul qiliş' }).click(),
    ]);
    assert.equal(result.status(), 200);
    const path = '/bookings/' + (await result.json()).id;
    // An acknowledgement alone doesn't mean a notification was displayed.
    // Observe Firefox's own list after the ACK, without booting Yondo again.
    await page.route(web + '/_test/inspect', (route) => route.fulfill({
      contentType: 'text/html', body: '<!doctype html><title>DEMO</title>',
    }));
    await page.goto(web + '/_test/inspect', { waitUntil: 'domcontentloaded' });
    const observed = await page.evaluate(async (path) => {
      const registration = await navigator.serviceWorker.ready;
      const deadline = Date.now() + 10000;
      do {
        const notices = await registration.getNotifications();
        const notice = notices.find((item) => item.data?.url === path);
        if (notice) {
          const valid = notice.title === 'Yondo'
            && /^Yangi (bildirişnoma|bildirishnoma): bron qabul qilindi$/.test(notice.body);
          notice.close();
          return valid;
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      } while (Date.now() < deadline);
      return false;
    }, path);
    assert.equal(observed, true, 'Expected the private-safe acceptance copy and exact booking link');
    console.log('PASS encrypted booking notification received with the app closed and the expected internal link');
    await page.goto(web + '/settings');
    await page.getByText(/Yoqilgan: ilova yopiq/).waitFor();
    const removed = page.waitForResponse((r) => r.url().includes('/api/v1/push/devices/') && r.request().method() === 'DELETE');
    await toggle.click();
    assert.equal((await removed).status(), 204);
    await page.getByText(/Öçirilgan\. Yoqsangiz/).waitFor();
    assert.equal(await page.evaluate(async () => !!(await (await navigator.serviceWorker.ready).pushManager.getSubscription())), false);
    console.log('PASS browser and API unregister. Provider was the local test relay.');
  } finally {
    await ctx.close();
  }
}, { pushRelay: true });
