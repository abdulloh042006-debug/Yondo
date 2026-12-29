import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { demoPage, localBrowser } from './local.mjs';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const labels = [
  ['uz', '1995', 'Natijalarni ko‘rsatish'],
  ['uz', '2026', 'Natijalarni körsatiş'],
  ['ru', '2026', 'Показать результаты'],
  ['en', '2026', 'Show results'],
];

// axe can skip generated placeholder text. Resolve oklab and alpha on the actual sheet.
function fieldContrast(input) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d');
  const field = getComputedStyle(input);
  const hint = getComputedStyle(input, '::placeholder');
  function paint(color, opacity = 1) {
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, v => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  }
  const surface = paint(getComputedStyle(input.closest('[role=dialog]')).backgroundColor);
  const bg = paint(field.backgroundColor);
  const border = paint(field.borderColor);
  paint(getComputedStyle(input.closest('[role=dialog]')).backgroundColor);
  paint(field.backgroundColor);
  const text = paint(hint.color, Number(hint.opacity));
  return { text: Math.max(bg / text, text / bg), edge: Math.max(border / surface, surface / border) };
}

// A soft keyboard can reduce only the visual viewport. This simulates its metrics,
// including a browser pan, without claiming an Android or iOS keyboard test.
async function keyboardViewport(price) {
  await price.evaluate(async input => {
    const viewport = window.visualViewport;
    const height = innerWidth === 680 ? 180 : innerWidth === 320 ? 278 : 410;
    const top = 32;
    const update = async () => {
      viewport.dispatchEvent(new Event('resize'));
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    };
    Object.defineProperties(viewport, {
      height: { configurable: true, value: height },
      offsetTop: { configurable: true, value: top },
    });
    try {
      await update();
      for (const el of [input, input.form.querySelector('[type=submit]')]) {
        const box = el.getBoundingClientRect();
        if (box.top < top || box.bottom > top + height ||
            !el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))) {
          throw new Error('The keyboard would cover the focused input or Apply');
        }
      }
    } finally {
      delete viewport.height;
      delete viewport.offsetTop;
      await update();
    }
  });
}

async function check(page, web, label, theme) {
  await page.goto(web);
  const excluded = page.getByRole('link', { name: /DEMO Madina/ });
  await excluded.waitFor();
  const open = page.locator('button.discover-filter');
  await open.click();
  const dialog = page.getByRole('dialog');
  const apply = dialog.getByRole('button', { name: label, exact: true });
  await apply.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => {
    const panel = document.querySelector('[role=dialog]');
    return panel && [panel, panel.parentElement].every(el => getComputedStyle(el).opacity === '1');
  });
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
  const language = dialog.locator('#f-lang');
  assert.equal(await language.getAttribute('placeholder'), 'uz');
  const contrast = await language.evaluate(fieldContrast);
  assert.ok(contrast.text >= 4.5 && contrast.edge >= 3, JSON.stringify(contrast));
  const reachable = () => apply.evaluate(el => {
    const box = el.getBoundingClientRect();
    const panel = el.closest('[role=dialog]');
    return box.height >= 44 && box.bottom <= Math.min(innerHeight, panel.getBoundingClientRect().bottom)
      && document.documentElement.scrollWidth === innerWidth && panel.scrollWidth === panel.clientWidth
      && el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
  });
  assert.ok(await reachable(), 'Apply must be visible before any scrolling');
  await page.evaluate(axeSource);
  const issues = await dialog.evaluate(async el => {
    const scan = await window.axe.run(el, { runOnly: ['wcag2a', 'wcag2aa'] });
    return scan.violations.filter(v => ['critical', 'serious'].includes(v.impact)).map(v => v.id);
  });
  assert.deepEqual(issues, []);
  await page.keyboard.press('Shift+Tab');
  assert.ok(await apply.evaluate(el => document.activeElement === el));
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'detached' });
  assert.ok(await open.evaluate(el => document.activeElement === el));
  await open.click();
  const price = dialog.locator('#f-price');
  await price.fill('1.234');
  assert.ok(await apply.isDisabled());
  await language.fill(' uz ');
  await price.fill('50 000');
  await price.scrollIntoViewIfNeeded();
  assert.ok(await reachable(), 'Apply must remain visible when editing the last field');
  if (page.viewportSize().width < 900) await keyboardViewport(price);
  assert.ok(await reachable(), 'Apply must remain visible after dismissing the keyboard');
  const filtered = page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.origin === web && url.pathname.endsWith('/discovery/companions')
      && url.searchParams.get('language') === 'uz' && url.searchParams.get('price_max_minor') === '5000000';
  });
  await apply.click();
  const response = await filtered;
  assert.equal(response.status(), 200);
  assert.deepEqual((await response.json()).items.map(x => x.display_name), ['DEMO Jasur']);
  await excluded.waitFor({ state: 'detached' });
  await page.getByRole('link', { name: /DEMO Jasur/ }).waitFor();
}

await localBrowser(async ({ browser, web }) => {
  for (const [width, height] of [[320, 568], [360, 800], [680, 360], [1440, 900]]) {
    for (const theme of ['yondo', 'yondo-tun']) for (const [lang, alphabet, label] of labels) {
      const page = await demoPage(browser, { width, theme, lang, alphabet });
      try {
        await page.setViewportSize({ width, height });
        await check(page, web, label, theme);
        console.log('PASS', width, height, theme, lang, lang === 'uz' ? alphabet : '');
      } finally {
        await page.close();
      }
    }
  }
}, { simulator: false });
