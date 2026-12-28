// Reproducible, masked evidence from the real build. All accounts use isolated DEMO data.
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { demoPage } from './local.mjs';

// Never put a booking, account ID, checkout reference or query in the manifest.
const routes = new Set([
  '/', '/account', '/auth/callback/telegram', '/bookings', '/favorites', '/help', '/login',
  '/notifications', '/privacy', '/settings', '/studio', '/terms', '/admin', '/admin/applications',
  '/admin/audit', '/admin/bookings', '/admin/deletions', '/admin/payments', '/admin/safety',
  '/admin/support', '/admin/users',
]);
function safeRoute(url) {
  const { pathname } = new URL(url);
  if (routes.has(pathname)) return pathname;
  for (const prefix of ['/c', '/bookings', '/admin/applications', '/pay', '/demo-pay']) {
    if (pathname.startsWith(prefix + '/')) return prefix + (prefix.endsWith('pay') ? '/:reference' : '/:id');
  }
  return '/*';
}

export function auditCapture({ web, browser }, { theme, width, output }) {
  assert.equal(new URL(web).hostname, '127.0.0.1');
  const dir = resolve(output, theme + '-' + width);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const roles = new Map();
  const failures = [];
  const records = [];
  let stage;
  const save = () => writeFileSync(join(dir, 'manifest.json'), JSON.stringify({
    theme, width, browser: browser.version(), seed: 'local DEMO SQLite with simulator', records, failures,
  }, null, 2) + '\n');
  const client = async (role) => {
    const page = await demoPage(browser, { width, theme });
    roles.set(page, role);
    page.setDefaultTimeout(60000);
    page.on('pageerror', () => { failures.push({ stage, reason: 'client exception' }); save(); });
    await page.route('**/*', (route) => new URL(route.request().url()).origin === web ? route.continue() : route.abort());
    return page;
  };
  const go = async (page, path) => {
    assert.equal(new URL(path, web).origin, web);
    await page.goto(web + path, { waitUntil: 'domcontentloaded' });
    await page.locator('main').waitFor();
  };
  async function step(name, fn) {
    stage = name;
    try {
      await fn();
    } catch (error) {
      // Omit locator arguments, API URLs, identifiers and DOM contents.
      const reason = error.name === 'TimeoutError' ? 'timeout' : error.name;
      failures.push({ stage: name, reason });
      console.log('CHECK', theme, width, stage, reason, error.stack?.split('\n').find((line) => line.includes('audit.mjs:'))?.trim());
      save();
    }
  }

  async function shot(page, screen, { anchor, bottom, loading } = {}) {
    assert.equal(new URL(page.url()).origin, web);
    if (!loading) {
      await page.waitForLoadState('networkidle');
      await page.locator('.skeleton:visible').first().waitFor({ state: 'hidden' });
      await page.locator('.toasts .toast:visible').first().waitFor({ state: 'hidden' });
    }
    if (anchor) await page.locator(anchor).first().evaluate((el) => {
      window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - 105, behavior: 'instant' });
    });
    if (bottom) await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    const layout = await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const root = document.documentElement;
      const privateText = /\+998|(?:e2e|demo)\d{5,}|[0-9a-f]{8}-[0-9a-f-]{27}|\b[0-9a-f]{8}\b|\b\d{6,}\b|[^ ]+@[^ ]+\.[a-z]{2,}|(?:demo-|YND-)[a-z0-9]+/i;
      for (const el of document.querySelectorAll('[data-audit-mask]')) el.removeAttribute('data-audit-mask');
      for (const el of document.querySelectorAll('body *:not(script):not(style)')) {
        if ([...el.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && privateText.test(node.nodeValue))
            || (el instanceof HTMLInputElement && privateText.test(el.value))) el.setAttribute('data-audit-mask', '');
      }
      return {
        theme: root.dataset.theme, language: root.lang, alphabet: localStorage.getItem('yondo.uzAlphabet'),
        scale: devicePixelRatio,
        width: innerWidth, height: innerHeight, scrollY: Math.round(scrollY),
        documentHeight: root.scrollHeight, overflow: Math.max(0, root.scrollWidth - innerWidth),
      };
    });
    assert.equal(layout.theme, theme);
    assert.equal(layout.width, width);
    const role = roles.get(page);
    const file = role + '-' + screen + '.png';
    const mask = page.locator('[data-audit-mask], .mono, input[type=password], input[type=tel], input[type=date], [autocomplete=one-time-code], [autocomplete=username]');
    await page.screenshot({ path: join(dir, file), animations: 'disabled', mask: [mask], maskColor: '#777572' });
    const result = layout.overflow ? 'BLOCKED' : 'PASS';
    records.push({ file, role, route: safeRoute(page.url()), captured: new Date().toISOString(), result, ...layout });
    if (layout.overflow > 0) failures.push({ stage: file, reason: 'horizontal overflow', pixels: layout.overflow });
    save();
    console.log('CAPTURE', theme, width, file, layout.overflow);
  }
  return { client, go, step, shot, records, failures };
}
