// Review default: both themes, phone and desktop. An optional "<theme> <width>"
// pair runs a single matrix cell. Each cell gets its own API, DB and profiles.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { auditCapture } from './capture.mjs';
import { demoLogin, demoNumber } from './login.mjs';
import { localBrowser } from './local.mjs';
import { profileEditor } from './profile.mjs';

const output = process.env.YONDO_AUDIT_DIR || join('e2e', 'shots', 'review-' + Date.now());
const themes = ['yondo', 'yondo-tun'];
const sizes = [360, 1440];
const [onlyTheme, onlyWidth] = process.argv.slice(2);
if (onlyTheme) assert(themes.includes(onlyTheme));
if (onlyWidth) assert(sizes.includes(Number(onlyWidth)));

for (const theme of themes) for (const width of sizes) {
  if ((onlyTheme && onlyTheme !== theme) || (onlyWidth && Number(onlyWidth) !== width)) continue;
  await localBrowser(async (env) => {
    const { web } = env;
    const { client, go, step, shot, records, failures } = auditCapture(env, { theme, width, output });
    const { otpLogin, toCodeLogin, finishSetup } = demoLogin(web);
    const publicPage = await client('public');
    const customer = await client('customer');
    const companion = await client('companion');
    const admin = await client('admin');
    const applicant = await client('applicant');
    const newcomer = await client('newcomer');
    const visit = async (p, path, name) => {
      await go(p, path);
      await shot(p, name);
    };
    const button = (p, name) => p.getByRole('button', { name, exact: true });
    const booking = async (p, place) => {
      await go(p, '/bookings');
      await p.locator('article', { hasText: place }).getByRole('link', { name: 'Batafsil' }).click();
      await p.locator('#bd-h').waitFor();
      assert.equal(await p.evaluate(() => scrollY), 0);
      assert.equal(await p.locator('.dock').count(), 0);
    };
    const settings = async (p, studio) => {
      await go(p, '/account');
      const gear = p.locator('main .appbar a[href="/settings"]');
      await gear.waitFor();
      assert.equal(await p.locator('a[href="/settings"]').count(), 1);
      assert.equal(await p.locator('#delete, #acc-h, main a[href="/studio"]').count(), 0);
      await shot(p, 'account');
      await shot(p, 'personal', { bottom: true });
      if (!studio) {
        await button(p, 'Tahrirlaş').click();
        await shot(p, 'personal-edit', { anchor: 'form.glass' });
        await button(p, 'Bekor qiliş').click();
      }
      await gear.click();
      await p.locator('#acc-h').waitFor();
      await button(p, 'Çiqiş').waitFor();
      await button(p, 'Hisobni öçiriş').waitFor();
      await p.getByRole('heading', { name: 'Men kimman', exact: true }).waitFor();
      assert.equal(await p.locator('a[href="/studio"]').count(), studio ? 1 : 0);
      await shot(p, 'settings');
      if (!studio) {
        for (const id of ['lang-h', 'look-h']) {
          const trigger = p.locator('#' + id);
          await trigger.click();
          await p.getByRole('dialog').waitFor();
          await shot(p, 'picker-' + id);
          await p.keyboard.press('Escape');
          await p.getByRole('dialog').waitFor({ state: 'detached' });
          assert.ok(await trigger.evaluate((el) => document.activeElement === el));
        }
        await shot(p, 'settings-push', { anchor: '.push-toggle' });
      }
      await shot(p, 'settings-roles', { anchor: '#acc-h' });
      await shot(p, 'settings-signout', { anchor: '#delete' });
      await shot(p, 'settings-about', { anchor: '#about-h' });
    };

    await step('discovery', async () => {
      await go(publicPage, '/');
      const profile = publicPage.getByRole('link', { name: /DEMO Madina profilini oçiş/ });
      await profile.waitFor();
      await shot(publicPage, 'discovery');
      await button(publicPage, 'Filtrlar').click();
      const sheet = publicPage.getByRole('dialog');
      await sheet.waitFor();
      await shot(publicPage, 'filters');
      const apply = button(sheet, 'Natijalarni körsatiş');
      assert.equal(await sheet.locator('#f-lang').getAttribute('placeholder'), 'uz');
      assert.ok(await apply.evaluate(el => {
        const box = el.getBoundingClientRect();
        const dialog = el.closest('[role=dialog]').getBoundingClientRect();
        return box.height >= 44 && box.bottom <= dialog.bottom && box.bottom <= innerHeight &&
          el.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
      }), 'Apply must be visible and reachable on opening the filters');
      await sheet.getByLabel('Eng yuqori narx (söm)').fill('50000');
      await shot(publicPage, 'filters-price');
      await apply.click();
      await sheet.waitFor({ state: 'detached' });
      await profile.waitFor({ state: 'detached' });
      await publicPage.getByText('DEMO Jasur').first().waitFor();
      await shot(publicPage, 'filtered');
      await visit(publicPage, '/?q=Madina', 'search');
      await profile.waitFor();
      await visit(publicPage, '/?q=zzzz-yoq', 'no-results');
      await button(publicPage, 'Filtrlarni tozalaş').click();
      await profile.click();
      await publicPage.getByRole('heading', { name: 'DEMO Madina', level: 1 }).waitFor();
      await shot(publicPage, 'profile');
      await shot(publicPage, 'profile-services', { bottom: true });
    });
    await step('network states', async () => {
      const route = '**/api/v1/discovery/companions?*';
      let release;
      const held = new Promise((resolve) => { release = resolve; });
      await publicPage.route(route, async (r) => { await held; await r.abort('failed'); }, { times: 1 });
      try {
        await go(publicPage, '/');
        await publicPage.locator('.skeleton').first().waitFor();
        await shot(publicPage, 'loading', { loading: true });
      } finally { release(); }
      await publicPage.getByRole('alert').first().waitFor();
      await shot(publicPage, 'network-error');
      await publicPage.unroute(route);
      await publicPage.getByRole('alert').getByRole('button').click();
      await publicPage.getByRole('link', { name: /DEMO Madina profilini oçiş/ }).waitFor();
      await shot(publicPage, 'network-recovered');
    });
    await step('public pages', async () => {
      for (const path of ['terms', 'privacy']) {
        await visit(publicPage, '/' + path, path);
        await shot(publicPage, path + '-end', { bottom: true });
      }
      await visit(publicPage, '/unlisted-demo-page', 'not-found');
      await visit(publicPage, '/auth/callback/telegram', 'callback-without-credentials');
      await visit(publicPage, '/login', 'login');
      await button(publicPage, 'Kiriş').click();
      await shot(publicPage, 'login-validation');
      await button(publicPage, 'Parolni unutdingizmi?').click();
      await shot(publicPage, 'reset');
    });
    await step('initial sign-in', async () => {
      const number = demoNumber('CUSTOMER');
      await toCodeLogin(customer);
      await shot(customer, 'code-login');
      await customer.getByLabel('Telefon raqami').fill(number);
      await customer.locator('.consent input').check();
      await button(customer, 'Kod yuboriş').click();
      const code = (await customer.locator('b.mono').first().innerText()).trim();
      await shot(customer, 'code-sent');
      await customer.getByLabel('Tasdiqlaş kodi').fill(code);
      await button(customer, 'Kiriş').click();
      await customer.locator('#setup-h').waitFor();
      assert.equal(await customer.locator('.dock, .topnav, .discovery-bell').count(), 0);
      await customer.locator('footer a[href="/help"]').waitFor();
      await shot(customer, 'setup');
      await finishSetup(customer, number);
    });
    await step('favorites', async () => {
      await visit(customer, '/favorites', 'favorites-empty');
      await visit(customer, '/?view=cards', 'deck');
      await button(customer, 'Keyingisi').click();
      await button(customer, 'Saqlaş').click();
      await button(customer, 'Saqlangan').waitFor();
      await shot(customer, 'deck-saved');
      await visit(customer, '/favorites', 'favorites');
    });
    await step('profile changes', () => profileEditor(customer, web));
    await step('account', async () => {
      await settings(customer, false);
      await visit(customer, '/notifications', 'notices-initial');
      await visit(customer, '/admin', 'admin-denied');
      await customer.getByText('Bu bölim siz uçun emas').waitFor();
      assert.equal(await customer.locator('.admin-layout').count(), 0);
    });
    await step('photos', async () => {
      // The temporary API stores the upload but has no download server. Return
      // the same one-pixel DEMO file only at its local test storage endpoint.
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
      await customer.route(web + '/__test_storage/**', (r) => r.fulfill({ contentType: 'image/png', body: png }));
      await go(customer, '/account');
      for (const name of ['first.png', 'second.png']) {
        await customer.locator('[data-testid=photo-input]').setInputFiles({ name, mimeType: 'image/png', buffer: png });
        await customer.getByText('Rasm yuklandi.').waitFor();
        await customer.getByText('Rasm yuklandi.').waitFor({ state: 'detached' });
      }
      await customer.getByAltText('Mening rasmim, 2').waitFor();
      await shot(customer, 'photos', { anchor: '#my-photos-h' });
      await button(customer, 'Asosiy qiliş').click();
      await customer.getByText('Asosiy rasm tanlandi.').waitFor();
      await shot(customer, 'photos-reordered', { anchor: '#my-photos-h' });
      await button(customer, 'Öçiriş').first().click();
      await customer.getByRole('dialog').waitFor();
      await shot(customer, 'photos-confirmation');
      await customer.keyboard.press('Escape');
    });
    await step('new role', async () => {
      await otpLogin(newcomer, demoNumber('VENDOR'));
      await visit(newcomer, '/bookings', 'empty');
      await newcomer.getByText('Hozirça bronlar yöq').waitFor();
      await go(newcomer, '/settings');
      await button(newcomer, 'Hamroh').click();
      await newcomer.locator('a[href="/studio"]').click();
      await newcomer.locator('#studio-tab-application').click();
      await shot(newcomer, 'application-empty');
      await newcomer.locator('#studio-tab-profile').click();
      await shot(newcomer, 'profile-blocker');
      await newcomer.close();
    });
    await step('help', async () => {
      await visit(customer, '/help', 'help');
      await customer.getByRole('button', { name: /SOS: favqulodda/ }).click();
      await customer.getByRole('dialog').waitFor();
      await shot(customer, 'sos');
      await customer.keyboard.press('Escape');
      await customer.locator('.faq summary').first().click();
      await shot(customer, 'faq', { anchor: '#faq-h' });
      await shot(customer, 'contacts', { anchor: '#tc-h' });
      const contacts = customer.locator('section[aria-labelledby="tc-h"]');
      await contacts.getByLabel('Ism').fill('DEMO');
      await contacts.getByLabel('Kontakt telefoni').fill(demoNumber('JASUR'));
      await button(contacts, 'Qöşiş').click();
      const remove = button(contacts, 'DEMO kontaktini öçiriş');
      await remove.waitFor();
      await shot(customer, 'contact-saved', { anchor: '#tc-h' });
      await remove.click();
      await contacts.getByText('Kontaktlar yöq.').waitFor();
      await shot(customer, 'support', { anchor: '#sup-h' });
      await button(customer, 'Murojaat yuboriş').click();
      await shot(customer, 'support-validation');
      await customer.getByLabel('Mavzu').selectOption('account');
      await customer.getByLabel('Murojaat matni').fill('DEMO — Profil sozlamalarini topişga yordam bering.');
      await button(customer, 'Murojaat yuboriş').click();
      await customer.getByText('Murojaat yuborildi. Javob şu yerda körinadi.').waitFor();
      await shot(customer, 'support-sent', { anchor: '#sup-h' });
    });
    await step('bookings', async () => {
      await visit(customer, '/bookings', 'list');
      await booking(customer, 'Magic City');
      await shot(customer, 'pending');
      await shot(customer, 'safety-actions', { bottom: true });
      await button(customer, 'Muammo haqida xabar beriş').click();
      await customer.getByRole('dialog').waitFor();
      await shot(customer, 'report');
      await customer.keyboard.press('Escape');
      await booking(customer, 'Yunusobod');
      await shot(customer, 'confirmed');
    });
    await step('studio', async () => {
      await otpLogin(companion, demoNumber('MADINA'));
      await settings(companion, true);
      await visit(companion, '/admin', 'admin-denied');
      await companion.getByText('Bu bölim siz uçun emas').waitFor();
      assert.equal(await companion.locator('.admin-layout').count(), 0);
      await go(companion, '/studio');
      for (const tab of ['status', 'application', 'profile', 'services', 'photos', 'availability']) {
        await companion.locator('#studio-tab-' + tab).click();
        await shot(companion, 'studio-' + tab);
      }
    });
    await step('test settlement', async () => {
      await booking(companion, 'Magic City');
      await shot(companion, 'request');
      const label = 'Qabul qiliş';
      await button(companion, label).click();
      const dialog = companion.getByRole('dialog');
      await dialog.waitFor();
      await shot(companion, 'confirm-accept');
      await button(dialog, label).click();
      await companion.getByText('Bron qabul qilindi.').waitFor();
      await shot(companion, 'accepted');
      await visit(customer, '/notifications', 'notices');
      const read = button(customer, 'Hammasini öqilgan deb belgilaş');
      await read.click();
      await read.waitFor({ state: 'detached' });
      await customer.reload();
      await shot(customer, 'notices-read');
      assert.equal(await read.count(), 0);
      await booking(customer, 'Magic City');
      await shot(customer, 'accepted');
      await button(customer, 'Tölovga ötiş').click();
      await customer.getByRole('link', { name: 'Tölov sahifasini oçiş' }).click();
      await customer.getByText(/Hech qanday pul yeçilmaydi/).waitFor();
      await shot(customer, 'simulator');
      await button(customer, 'Rad etiş (DEMO)').click();
      await button(customer, 'Tölovga qayta uriniş').waitFor();
      await shot(customer, 'payment-failed');
      await button(customer, 'Tölovga qayta uriniş').click();
      await customer.getByRole('link', { name: 'Tölov sahifasini oçiş' }).click();
      await button(customer, 'Tölovni tasdiqlaş (DEMO)').click();
      await customer.getByText('Tölov holati: Tölangan', { exact: true }).first().waitFor();
      await shot(customer, 'test-paid');
      // Screen reader activation has no pointer or key events. Confirm the two-step fallback.
      const cancel = 'Bronni bekor qiliş';
      await button(customer, cancel).evaluate((el) => el.click());
      const group = customer.getByRole('group', { name: cancel, exact: true });
      await shot(customer, 'cancel-confirm', { anchor: '.hold-two-step' });
      await button(group, 'Ha, bronni bekor qiliş').click();
      await customer.getByText('Bekor qilingan', { exact: true }).first().waitFor();
      await customer.getByText(/Haqiqiy pul yeçilmadi va qaytarilmadi/).waitFor();
      await customer.getByText('Tölov holati: Tölangan', { exact: true }).first().waitFor();
      assert.equal(await button(customer, cancel).count(), 0);
      await shot(customer, 'cancel-review', { anchor: '#bd-h' });
      await visit(customer, '/pay/DEMO-NO-TRANSFER', 'manual-unavailable');
    });
    await step('meeting', async () => {
      await booking(customer, 'Yunusobod');
      await button(customer, 'Keldim').click();
      await customer.getByText('Kelganlar: 1 / 2').waitFor();
      await shot(customer, 'check-in');
      await booking(companion, 'Yunusobod');
      await button(companion, 'Keldim').click();
      await button(companion, 'Uçraşuvni boşlaş').click();
      await companion.getByText('Davom etmoqda').first().waitFor();
      await customer.reload();
      await shot(customer, 'active');
      await button(customer, 'Tugatdim').click();
      await customer.getByText(/ikkinçi tomon kutilmoqda/).waitFor();
      await button(companion, 'Tugatdim').click();
      await companion.getByText('Yakunlangan').first().waitFor();
      await customer.reload();
      await shot(customer, 'completed');
      await shot(customer, 'review', { anchor: '#bd-rev-h' });
    });
    await step('applicant', async () => {
      await otpLogin(applicant, demoNumber('SEVARA'));
      await go(applicant, '/studio');
      await applicant.locator('#studio-tab-application').click();
      await shot(applicant, 'application-pending');
    });
    await step('admin access', async () => {
      await otpLogin(admin, demoNumber('WELL_KNOWN_ADMIN'));
      await go(admin, '/admin');
      await admin.locator('.admin-totals').waitFor();
      await shot(admin, 'dashboard');
      if (width === 360) await admin.locator('.admin-menu select').selectOption('/admin/applications');
      else await admin.locator('.admin-nav a[href="/admin/applications"]').click();
      await admin.getByText('DEMO Sevara').waitFor();
      await shot(admin, 'applications');
      await button(admin, 'Rad etilgan').click();
      await admin.getByText('Bu filtr böyiça arizalar yöq').waitFor();
      await shot(admin, 'applications-empty');
      await button(admin, 'Hammasi').click();
      await admin.getByText('DEMO Madina').waitFor();
      await shot(admin, 'applications-all');
      await admin.getByRole('link', { name: /DEMO Sevara/ }).click();
      await admin.getByRole('heading', { name: 'Profil kontenti' }).waitFor();
      await shot(admin, 'application');
      await button(admin, 'Arizani tasdiqlaş').click();
      await admin.getByRole('dialog').waitFor();
      await shot(admin, 'approve');
      await admin.keyboard.press('Escape');
      await button(admin, 'Arizani rad etiş').click();
      const reject = button(admin.getByRole('dialog'), 'Rad etiş');
      assert.ok(await reject.isDisabled());
      const reason = 'DEMO — arizaga tavsif qöşing.';
      await admin.getByLabel('Rad etiş sababi').fill(reason);
      await shot(admin, 'reject');
      await reject.click();
      await admin.getByText('Qaror saqlandi: rad etildi.').waitFor();
      await applicant.reload();
      await applicant.locator('#studio-tab-application').click();
      await applicant.getByRole('tabpanel').getByText(reason).waitFor();
      await shot(applicant, 'application-rejected');
    });
    for (const path of ['safety', 'users', 'support', 'deletions', 'bookings', 'payments', 'audit']) {
      await step('admin-' + path, async () => {
        await visit(admin, '/admin/' + path, path);
        if (path === 'safety') {
          await button(admin, 'Körib çiqildi deb belgilaş').first().click();
          await admin.getByRole('dialog').waitFor();
          await shot(admin, 'safety-review');
          await admin.keyboard.press('Escape');
          await button(admin, 'SOS signallari').click();
          await admin.getByText('SOS signallari yöq', { exact: true }).waitFor();
          await shot(admin, 'sos-queue');
        }
        if (path === 'users') {
          await button(admin, 'Holatni özgartiriş').first().click();
          await admin.getByRole('dialog').waitFor();
          await shot(admin, 'status-dialog');
          await admin.keyboard.press('Escape');
          await admin.getByLabel('Hisob holati').selectOption('verification_pending');
          await shot(admin, 'users-pending');
        }
        if (path === 'support') {
          const reply = 'DEMO — Profilni oçib, Sozlamalarni tanlang.';
          await admin.getByLabel('Javob matni').fill(reply);
          await shot(admin, 'reply');
          await button(admin, 'Javob yuboriş').click();
          await admin.getByText('Javob yuborildi.').waitFor();
          await go(customer, '/help');
          await customer.getByText(reply, { exact: false }).waitFor();
          await shot(customer, 'answered', { bottom: true });
        }
        if (path === 'audit') {
          await admin.getByLabel('Turi').selectOption('account_erased');
          await admin.getByText('Yozuvlar yöq').waitFor();
          await shot(admin, 'audit-empty');
        }
        if (path === 'payments') {
          await admin.getByText('Kutilayotgan tölov yöq.', { exact: true }).waitFor();
          await button(admin, 'Qabul qilingan').click();
          await admin.getByText('Hali tölov qabul qilinmagan.', { exact: true }).waitFor();
          await shot(admin, 'payments-received');
        }
      });
    }
    console.log(theme, width, records.length, 'screens,', failures.length, 'checks to review');
    if (failures.length) process.exitCode = 1;
  });
}
