import { describe, expect, it } from 'vitest';
import type { Schemas } from '../api/client';
import { paymentAction, withPayment } from './payment';

const booking = { id: 'b1', status: 'accepted', starts_at: '2099-01-01T00:00:00Z' } as const;
const demo = 'demo-0123456789abcdef0123456789abcdef';
const url = `https://demo.test/demo-pay/${demo}`;
const bill = { id: 'bill-1', status: 'pending', checkout_url: url } as Schemas['PaymentResponse'];
const failed = { ...bill, status: 'failed' } as const;

describe('paymentAction', () => {
  it('only describes simulation when every flagged attempt is explicitly a DEMO payment', () => {
    const cancelled = { ...booking, status: 'cancelled' } as const;
    const simulated = { ...bill, status: 'succeeded', is_demo: true, refund_required: true } as const;
    const unknown = { ...failed, refund_required: true };
    expect(paymentAction(cancelled, true, [simulated]).review).toBe('demoPay.review');
    expect(paymentAction(cancelled, false, [simulated]).review).toBe('demoPay.review');
    expect(paymentAction(cancelled, true, [simulated, unknown]).review).toBe('bd.pay.review');
    expect(paymentAction(cancelled, true, [failed]).review).toBeUndefined();
  });

  it('does not allow checkout before history loads, on expired bookings, or for the companion', () => {
    expect(paymentAction(booking, true).key).toBeUndefined();
    for (const action of [
      paymentAction(booking, false, [bill]),
      paymentAction(booking, true, [bill], Date.parse(booking.starts_at)),
      paymentAction({ ...booking, status: 'cancelled' }, true, [bill]),
    ]) expect([action.key, action.url, action.demo]).toEqual([undefined, undefined, undefined]);
  });

  it('uses one key through timeouts, rotating it only after verified failure', () => {
    const initial = paymentAction(booking, true, []).key;
    expect(initial).toBeTruthy();
    expect(paymentAction(booking, true, [{ ...bill, status: 'creating' }]).key).toBe(initial);
    const action = paymentAction(booking, true, [failed]);
    expect(action.url).toBeUndefined();
    expect(action.key).toBeTruthy();
    expect(action.key).not.toBe(initial);
    expect(paymentAction(booking, true, [{ ...bill, id: 'bill-2', status: 'creating' }, failed]).key).toBe(action.key);
  });

  it('keeps a pending bill first and isolates the simulator from external links', () => {
    const history = withPayment([failed], { ...bill, id: 'bill-2' });
    expect(paymentAction(booking, true, history)).toMatchObject({ demo, url, key: undefined });
    for (const checkout_url of ['http://example.org', 'javascript:void(0)', 'https://a:b@example.test', 'invalid']) {
      const action = paymentAction(booking, true, [{ ...bill, checkout_url }]);
      expect([action.url, action.key]).toEqual([undefined, undefined]);
    }
    expect(withPayment(history, { ...history[0], status: 'succeeded' })).toHaveLength(2);
  });
});
