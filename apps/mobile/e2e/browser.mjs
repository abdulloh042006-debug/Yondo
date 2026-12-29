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

// Print the failing line, never a Playwright locator's value or the DOM around it.
export function failure(error) {
  const where = error.stack?.match(/\b([\w-]+\.mjs:\d+:\d+)\b/)?.[1] ?? 'unknown';
  return (error.name ?? 'Error') + ' at ' + where;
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
  return { mask: [page.locator('[data-private], input, textarea, .mono')], maskColor: '#777572' };
}
