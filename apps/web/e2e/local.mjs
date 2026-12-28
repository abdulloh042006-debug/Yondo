// A disposable, loopback-only deployment of the production build and real API.
import { spawn } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright-core';

export async function localBrowser(run, { simulator = true, dist = 'dist', pushRelay = false } = {}) {
  if (!existsSync(resolve(dist, 'index.html'))) throw new Error('Build the app first');
  const listener = createServer().listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  const web = `http://127.0.0.1:${port}`;
  listener.close();
  await once(listener, 'close');
  const child = spawn(process.env.YONDO_PY ?? 'python', [
    'e2e/server.py', String(port), '--temporary', ...(simulator ? ['--simulator'] : []),
    ...(pushRelay ? ['--push-relay'] : []),
  ], {
    env: {
      ...process.env,
      YONDO_WEB_DIST: resolve(dist),
      YONDO_AUTH_OTP_IP_RATE_LIMIT_PER_MINUTE: '0',
      YONDO_AUTH_OTP_MAX_PER_DAY: '1000',
      YONDO_AUTH_OTP_MAX_PER_HOUR: '1000',
      YONDO_AUTH_REQUIRE_PASSWORD_SETUP: 'true',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let ready = false;
  let stderr = '';
  let error;
  child.on('error', (e) => { error = e; });
  child.stderr.on('data', (d) => { stderr = (stderr + d).slice(-500); });
  const relay = new EventEmitter();
  createInterface({ input: child.stdout }).on('line', (line) => {
    if (line === 'SEED_DONE') ready = true;
    if (pushRelay && line === 'RELAY ack') relay.emit('ack');
  });
  let browser;
  try {
    const until = Date.now() + 90000;
    for (;;) {
      if (error) throw error;
      if (child.exitCode !== null || Date.now() > until) throw new Error(`Local seed failed: ${stderr}`);
      if (ready && await fetch(web, { signal: AbortSignal.timeout(3000) }).then((r) => r.ok, () => false)) break;
      await delay(100);
    }
    browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
    return await run({ browser, web, relay });
  } finally {
    await browser?.close();
    child.kill();
  }
}

export async function demoPage(browser, { width = 360, theme = 'yondo', lang = 'uz', alphabet = '2026' } = {}) {
  const page = await browser.newPage({
    viewport: { width, height: width >= 900 ? 900 : 800 },
    locale: 'uz-UZ', reducedMotion: 'reduce', hasTouch: width < 600,
  });
  await page.addInitScript(({ theme, lang, alphabet }) => {
    localStorage.setItem('yondo.intro.off', '1');
    localStorage.setItem('yondo.uzAlphabet', alphabet);
    localStorage.setItem('yondo.theme', theme);
    localStorage.setItem('yondo.lang', lang);
  }, { theme, lang, alphabet });
  return page;
}
