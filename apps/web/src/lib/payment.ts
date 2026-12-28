import type { components } from '../api/schema';

type Payment = components['schemas']['PaymentResponse'];
type Booking = Pick<components['schemas']['BookingResponse'], 'id' | 'starts_at' | 'status'>;

/** The API sorts newest first. Only an explicitly failed attempt allows a new bill. */
export function paymentAction(booking: Booking, customer: boolean, history?: Payment[], now = Date.now()) {
  const latest = history?.[0];
  const payable = !!history && customer && booking.status === 'accepted' && Date.parse(booking.starts_at) > now;
  const canStart = payable && (!latest || latest.status === 'creating' || latest.status === 'failed');
  // A deterministic key is shared by all tabs and both clients, even when storage is disabled.
  const previous = history?.find((row) => row.status === 'failed');
  const key = canStart ? `booking:${booking.id}:${previous?.id ?? 'initial'}` : undefined;
  const url = payable && latest?.status === 'pending' ? checkoutUrl(latest.checkout_url) : undefined;
  // Keep the simulator on our own authenticated session. Never copy a bearer token to a link.
  const demo = url?.match(/^https:\/\/[^/?#]+\/demo-pay\/(demo-[0-9a-f]{32})$/)?.[1];
  const flagged = history?.filter((row) => row.refund_required);
  const review = !flagged?.length ? undefined
    : flagged.every((row) => row.is_demo) ? 'demoPay.review' as const : 'bd.pay.review' as const;
  return { latest, key, url, demo, review };
}

function checkoutUrl(raw: string | null) {
  if (!raw) return;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' && parsed.hostname && !parsed.username && !parsed.password) return raw;
  } catch {
    // A malformed link is not a reason to create a second attempt.
  }
}

export function withPayment(history: Payment[] | undefined, payment: Payment) {
  return [payment, ...(history ?? []).filter((row) => row.id !== payment.id)];
}
