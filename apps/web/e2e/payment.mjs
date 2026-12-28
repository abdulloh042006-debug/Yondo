// Two real accounts and a simulated bill, settled by the real verified webhook path.
import assert from 'node:assert/strict';
import { demoLogin, demoNumber } from './login.mjs';
import { localBrowser, demoPage } from './local.mjs';

await localBrowser(async ({ browser, web }) => {
  const { otpLogin } = demoLogin(web);
  const customer = await demoPage(browser);
  const companion = await demoPage(browser, { width: 1440, theme: 'yondo-tun' });
  const errors = [];
  for (const page of [customer, companion]) page.on('pageerror', (e) => errors.push(e.message));
  await otpLogin(companion, demoNumber('MADINA'));
  await companion.goto(`${web}/bookings`);
  const card = (page) => page.locator('article', { hasText: 'DEMO: Magic City kafesi' });
  const accept = { name: 'Qabul qiliş' };
  await card(companion).getByRole('link', { name: 'Batafsil' }).click();
  await companion.getByRole('button', accept).click();
  await companion.getByRole('dialog').getByRole('button', accept).click();
  await companion.getByText('Bron qabul qilindi.').waitFor();
  await otpLogin(customer, demoNumber('CUSTOMER'));
  await customer.goto(`${web}/bookings`);
  await card(customer).getByRole('link', { name: 'Batafsil' }).click();
  await customer.getByRole('heading', { name: 'Bron tafsilotlari' }).waitFor();
  assert.equal(await customer.evaluate(() => window.scrollY), 0);
  assert.equal(await customer.locator('.dock').count(), 0);
  const create = async (name) => {
    const reply = customer.waitForResponse((r) => r.url().includes('/payments/bookings/') && r.request().method() === 'POST');
    await customer.getByRole('button', { name }).click();
    const res = await reply;
    assert.equal(res.status(), 201);
    const bill = await res.json();
    assert.equal(bill.status, 'pending');
    assert.equal(bill.is_demo, true);
    assert.equal('provider_reference' in bill, false);
    assert.equal(bill.amount_minor, bill.subtotal_minor);
    assert.equal(bill.platform_fee_minor, Math.floor((bill.subtotal_minor * 500 + 5000) / 10000));
    await customer.getByRole('link', { name: 'Tölov sahifasini oçiş' }).click();
    await customer.getByText(/Hech qanday pul yeçilmaydi/).waitFor();
    assert.equal(new URL(customer.url()).origin, web);
    return bill;
  };
  const first = await create('Tölovga ötiş');
  const firstUrl = customer.url();
  await companion.goto(`${web}/bookings/${first.booking_id}`);
  await companion.getByText('Tölovni mijoz amalga oşiradi.').waitFor();
  assert.equal(await companion.getByRole('link', { name: 'Tölov sahifasini oçiş' }).count(), 0);
  await customer.getByRole('button', { name: 'Rad etiş (DEMO)' }).click();
  await customer.getByText('Tölov holati: Amalga oşmadi').waitFor();
  await customer.reload();
  const second = await create('Tölovga qayta uriniş');
  assert.notEqual(firstUrl, customer.url());
  assert.notEqual(first.id, second.id);
  await customer.getByRole('button', { name: 'Tölovni tasdiqlaş (DEMO)' }).click();
  await customer.waitForURL(`${web}/bookings/${first.booking_id}`);
  const receipt = (page) => page.locator('section[aria-labelledby="bd-pay-h"]');
  const paid = 'Tölov holati: Tölangan';
  await receipt(customer).getByText(paid, { exact: true }).waitFor();
  assert.equal(await customer.getByText(paid, { exact: true }).count(), 1);
  assert.equal(await customer.locator('.toast', { hasText: 'Amalga oşmadi' }).count(), 0);
  for (const page of [customer, companion]) {
    await page.reload();
    await receipt(page).getByText(paid, { exact: true }).waitFor();
    await receipt(page).getByText('DEMO', { exact: true }).waitFor();
    await page.getByText('Tasdiqlangan', { exact: true }).first().waitFor();
    assert.equal(await page.getByRole('button', { name: 'Tölovga qayta uriniş' }).count(), 0);
  }
  const cancel = customer.getByRole('button', { name: 'Bronni bekor qiliş', exact: true });
  let cancellations = 0;
  customer.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/bookings/' + first.booking_id + '/cancel')) cancellations++;
  });
  await cancel.tap();
  assert.equal(cancellations, 0);
  // An ordinary short tap must leave the booking alone. The destructive
  // action requires one continuous 1.5 s press. audit.mjs covers assistive activation.
  await cancel.click({ delay: 1800 });
  await customer.getByText('Bekor qilingan', { exact: true }).first().waitFor();
  assert.equal(cancellations, 1);
  await companion.reload();
  for (const page of [customer, companion]) {
    await page.getByText('Bekor qilingan', { exact: true }).first().waitFor();
    await receipt(page).getByText(/Haqiqiy pul yeçilmadi va qaytarilmadi/).waitFor();
    await receipt(page).getByText(paid, { exact: true }).waitFor();
    await receipt(page).getByText('DEMO', { exact: true }).waitFor();
    assert.equal(await receipt(page).getByRole('link').count(), 0);
  }
  await customer.goto(firstUrl);
  await customer.getByRole('link', { name: 'Bronga qaytiş' }).waitFor();
  assert.equal(await customer.getByRole('button', { name: /DEMO/ }).count(), 0);
  assert.deepEqual(errors, []);
  console.log('PASS  customer + companion, accept → DEMO failure → reload → separate retry → confirmed → cancelled on both, 5%, simulation label, no charge, refund or old link reuse');
});
