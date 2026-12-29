// Two independent Expo clients, same disposable FastAPI instance with --simulator.
import assert from 'node:assert/strict';

const button = (p, name) => p.getByRole('button', { name, exact: true });
const exact = (p, value) => p.getByText(value, { exact: true }).first();
const bookings = (p) => p.getByRole('tab', { name: 'Bookings', exact: true }).click();
const detail = p => p.getByRole('button', { name: /^Details/ }).filter({ hasText: 'Magic City' }).first().click();
const noCheckout = async p => {
  for (const label of ['Go to payment', 'Retry payment', 'Open the payment page']) {
    assert.equal(await button(p, label).count(), 0);
  }
};
async function checkout(page, label) {
  const reply = page.waitForResponse(r => r.url().includes('/payments/bookings/') && r.request().method() === 'POST');
  await button(page, label).click();
  const response = await reply;
  assert.equal(response.status(), 201);
  const bill = await response.json();
  assert.equal(bill.status, 'pending');
  assert.equal(bill.is_demo, true);
  assert.equal('provider_reference' in bill, false);
  assert.equal(bill.amount_minor, bill.subtotal_minor);
  assert.equal(bill.platform_fee_minor, Math.floor((bill.subtotal_minor * 500 + 5000) / 10000));
  await button(page, 'Open the payment page').click();
  await page.getByRole('dialog', { name: 'Test payment page' }).waitFor();
  return bill;
}

export async function receipt(customer, companion, capture) {
  let cancellations = 0;
  let blocks = 0;
  customer.on('request', r => {
    if (r.method() === 'POST' && r.url().endsWith('/cancel')) cancellations++;
    if (r.method() === 'PUT' && r.url().endsWith('/block')) blocks++;
  });
  await bookings(customer);
  await capture(customer, 'customer-bookings', exact(customer, 'DEMO: Magic City kafesi'));
  await detail(customer);
  await capture(customer, 'customer-pending', exact(customer, 'Test payment opens once the companion accepts the booking.'));
  await noCheckout(customer);

  await bookings(companion);
  await detail(companion);
  await capture(companion, 'companion-request', button(companion, 'Accept'));
  await button(companion, 'Accept').click();
  await button(companion.getByRole('dialog'), 'Accept').click();
  await exact(companion, 'The customer pays.').waitFor();
  await noCheckout(companion);

  await bookings(customer);
  await detail(customer);
  await capture(customer, 'customer-accepted', button(customer, 'Go to payment'));
  const first = await checkout(customer, 'Go to payment');
  await capture(customer, 'customer-simulator', button(customer, 'Reject (DEMO)'));
  await bookings(companion);
  await detail(companion);
  await capture(companion, 'companion-waiting', exact(companion, 'The customer pays.'));
  await noCheckout(companion);
  await button(customer, 'Reject (DEMO)').click();
  await capture(customer, 'customer-failed', exact(customer, 'Payment status: Failed'));

  await customer.reload();
  await bookings(customer);
  await detail(customer);
  const next = await checkout(customer, 'Retry payment');
  assert.ok(first.id !== next.id && first.checkout_url !== next.checkout_url);
  await button(customer, 'Confirm payment (DEMO)').click();
  await bookings(companion);
  await exact(customer, 'Confirmed').waitFor();
  await detail(companion);
  for (const [page, role] of [[customer, 'customer'], [companion, 'companion']]) {
    await capture(page, role + '-paid', exact(page, 'Payment status: Paid'));
    await exact(page, 'DEMO').waitFor();
    assert.equal(await exact(page, 'Payment status: Failed').count(), 0);
    await noCheckout(page);
  }

  const cancel = button(customer, 'Cancel booking');
  await cancel.scrollIntoViewIfNeeded();
  await cancel.click({ delay: 350 });
  await customer.waitForTimeout(1600);
  assert.equal(cancellations, 0);
  assert.equal(await customer.getByRole('dialog').count(), 0);
  // Assistive activation has no pointer and requires an explicit second action.
  await cancel.evaluate(el => el.click());
  await button(customer, 'Yes, cancel booking').waitFor();
  await capture(customer, 'customer-cancel-confirm');
  await button(customer, 'No').click();
  assert.equal(cancellations, 0);
  await cancel.click({ delay: 1800 });
  await exact(customer, 'Booking cancelled.').waitFor();
  assert.equal(cancellations, 1);
  await bookings(companion);
  await detail(companion);
  for (const [page, role] of [[customer, 'customer'], [companion, 'companion']]) {
    await exact(page, 'Cancelled').waitFor();
    const flag = exact(page, 'This test payment was flagged for manual review. No money was charged or refunded.');
    await flag.scrollIntoViewIfNeeded();
    await capture(page, role + '-cancelled', flag);
    assert.equal(await exact(page, 'Payment status: Failed').count(), 0);
    await noCheckout(page);
  }
  await button(customer, 'Block').evaluate(el => el.click());
  await button(customer, 'Yes, block').waitFor();
  assert.equal(blocks, 0);
  await button(customer, 'Yes, block').click();
  await button(customer, 'Unblock').waitFor();
  assert.equal(blocks, 1);
  await button(customer, 'Unblock').click();
  await button(customer, 'Block').waitFor();
  assert.equal(cancellations, 1);
  console.log('PASS mobile DEMO retry, fee, two receipts, cancellation, block and unblock');
}
