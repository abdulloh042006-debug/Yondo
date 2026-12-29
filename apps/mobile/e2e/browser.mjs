import { createRequire } from 'node:module';

// Reuse the Web workspace's pinned Playwright when testing a specified
// Chromium build. Developers with the full Playwright install can keep it.
const require = createRequire(import.meta.url);
const web = createRequire(new URL('../../web/package.json', import.meta.url));
export function launchBrowser() {
  const executablePath = process.env.CHROME;
  const { chromium } = executablePath ? web('playwright-core') : require('playwright');
  return chromium.launch({ executablePath, args: ['--no-sandbox'] });
}

// These scenarios create and mutate accounts. Only use a disposable local seed.
export function demoOrigin(raw = 'http://127.0.0.1:8765') {
  const url = new URL(raw);
  if (!['http:', 'https:'].includes(url.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      || url.href !== url.origin + '/') throw new Error('Expected a loopback DEMO origin');
  return url.origin;
}

// Capture scripts can open new tabs. Keep their traffic inside the named
// disposable apps and make account deletion impossible during a recording.
export async function restrictCapture(ctx, ...sites) {
  const allowed = new Set(sites.map(site => demoOrigin(site)));
  await ctx.route('**/*', route => {
    const req = route.request();
    const target = new URL(req.url());
    if (!allowed.has(target.origin)) return route.abort();
    if (target.pathname.endsWith('/account/deletion') && req.method() !== 'GET') return route.abort();
    return route.continue();
  });
}

// Print the failing line, never a Playwright locator's value or the DOM around it.
export function failure(error) {
  const frames = error.stack?.match(/\b[\w-]+\.mjs:\d+:\d+\b/g) ?? [];
  return (error.name ?? 'Error') + ' at ' + (frames.slice(0, 3).join(' ← ') || 'unknown');
}

export async function maskPrivate(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const sensitive = /\+998|\bqa\.[\w.-]+|\b\d{4}-\d{2}-\d{2}\b|(?:smoke|e2e)\d{3,}|\b[0-9a-f]{8}(?:-[0-9a-f-]{27})?\b|\b\d{6,}\b|[^ ]+@[^ ]+\.[a-z]{2,}|(?:demo-|YND-)[a-z0-9]+/i;
    for (const el of document.querySelectorAll('[data-private]')) el.removeAttribute('data-private');
    for (const el of document.querySelectorAll('body *:not(script):not(style)')) {
      if (Array.from(el.childNodes).some(n => n.nodeType === Node.TEXT_NODE && sensitive.test(n.nodeValue))) {
        el.setAttribute('data-private', '');
      }
    }
  });
  // A screen-space rectangle on a blank search box or switch behind a modal
  // would otherwise conceal the foreground title or the selected option.
  return { mask: [page.locator('[data-private], input:not([type=checkbox]):not(:placeholder-shown), textarea, .mono')], maskColor: '#777572' };
}
