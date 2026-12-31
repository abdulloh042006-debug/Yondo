// Isolated Designer Pro before/after captures, reusing the project's genuine local API/DEMO fixtures.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { auditCapture } from './capture.mjs';
import { demoLogin, demoNumber } from './login.mjs';
import { localBrowser } from './local.mjs';

const dist = process.env.DESIGNER_DIST || 'dist';
const output = resolve(process.env.YONDO_AUDIT_DIR || 'e2e/shots/designer-pro');
let failures = 0;
for (const theme of ['yondo', 'yondo-tun']) for (const width of [360, 1440]) {
  await localBrowser(async (env) => {
    const { client, go, shot, step, records, failures: errors } = auditCapture(env, { theme, width, output });
    const publicPage = await client('public');
    await step('discovery', async () => {
      await go(publicPage, '/');
      const profile = publicPage.getByRole('link', { name: /DEMO Madina profilini oçiş/ });
      await profile.waitFor();
      await shot(publicPage, 'discovery');
      await publicPage.getByRole('button', { name: 'Filtrlar', exact: true }).click();
      await publicPage.getByRole('dialog').waitFor();
      await shot(publicPage, 'filters');
      await publicPage.keyboard.press('Escape');
      await profile.click();
      await publicPage.getByRole('heading', { name: 'DEMO Madina', level: 1 }).waitFor();
      await shot(publicPage, 'profile');
    });
    await step('login', async () => {
      await go(publicPage, '/login');
      await shot(publicPage, 'login');
    });
    const admin = await client('admin');
    await step('admin', async () => {
      await demoLogin(env.web).otpLogin(admin, demoNumber('WELL_KNOWN_ADMIN'));
      await go(admin, '/admin');
      await admin.locator('.admin-totals .stat').first().waitFor();
      await shot(admin, 'dashboard');
      await go(admin, '/admin/users');
      await admin.locator('.admin-layout').waitFor();
      await shot(admin, 'users');
    });
    assert.ok(records.length > 0);
    failures += errors.length;
    console.log('DESIGNER_PREVIEW', theme, width, records.length, errors.length);
  }, { dist });
}
if (failures) process.exitCode = 1;
