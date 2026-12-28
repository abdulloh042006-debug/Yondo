import { BookingSafety, CompanionDecision } from './BookingActions';
import { BookingChat } from './BookingChat';
import { AppBar } from '../ui/AppBar';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiError, type Schemas } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { t, type Key } from '../i18n';
import { formatInterval, formatMoney } from '../lib/format';
import { BOOKING_STATUS, roleLabel, serviceLabel } from '../lib/labels';
import { paymentAction, withPayment } from '../lib/payment';
import { useResource } from '../lib/useResource';
import { Empty, ErrorState, Loading, StatusTag, useToast } from '../ui/feedback';
import { TextArea } from '../ui/form';
import { Reveal } from '../ui/motion';
import { ServiceIcon } from '../ui/ServiceIcon';
import { SosButton } from '../ui/Sos';

type Booking = Schemas['BookingResponse'];
type Payment = Schemas['PaymentResponse'];
type Meeting = Schemas['MeetingState'];
type Review = Schemas['ReviewRead'];

const MEETING_STEP = ['confirmed', 'active'];
const PAYMENT_STATUS = ['creating', 'pending', 'succeeded', 'failed'];

/** One booking end to end: payment → meeting → chat → review, plus safety tools. Every rule is the server's. */
export function BookingDetail() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const res = useResource((signal) => api.get<Booking>(`/bookings/${id}`, { signal }), [id, user?.id]);
  const blocks = useResource((signal) => api.get<string[]>('/safety/blocked-bookings', {
    query: { booking_id: id }, signal,
  }), [id, user?.id]);

  if (res.loading && !res.data) return <Loading />;
  if (res.error) {
    return res.error.status === 404 ? (
      <Empty title={t('bd.notFound')} action={<Link className="btn" to="/bookings">{t('bd.back')}</Link>} />
    ) : (
      <ErrorState error={res.error} onRetry={res.reload} />
    );
  }
  const b = res.data;
  if (!b || !user) return null;
  const mine = b.customer_id === user.id;

  return (
    <div key={b.id} className="stack booking-detail">
      <AppBar back="/bookings" title={t('bd.title')}
        actions={MEETING_STEP.includes(b.status) ? <SosButton className="btn sm booking-sos" /> : undefined} />
      <Reveal>
        <section className="glass pad stack" aria-labelledby="bd-h">
          <div className="spread">
            <h2 id="bd-h" className="booking-service">
              <span><ServiceIcon code={b.service_code} size={20} /></span>{serviceLabel(b.service_code)}
            </h2>
            <StatusTag map={BOOKING_STATUS} value={b.status} />
          </div>
          <dl className="kv">
            <dt>{t('common.time')}</dt><dd>{formatInterval(b.starts_at, b.ends_at)}</dd>
            <dt>{t('common.place')}</dt><dd>{b.meeting_place}</dd>
            <dt>{t('common.price')}</dt><dd>{formatMoney(b.price_minor, b.currency)}</dd>
            <dt>{t('bookings.yourRole')}</dt><dd>{roleLabel(mine ? 'customer' : 'companion')}</dd>
          </dl>
          {!mine && user.roles?.includes('companion') && b.status === 'pending' && (
            <CompanionDecision booking={b} onChanged={res.setData} />
          )}
        </section>
      </Reveal>
      {b.status === 'pending' ? (
        <p className="booking-note">{t('bd.pay.notNow')}</p>
      ) : (
        <PaymentSection booking={b} isCustomer={mine} onChanged={res.reload} />
      )}
      {MEETING_STEP.includes(b.status) && <MeetingSection booking={b} onChanged={res.reload} />}
      <BookingChat booking={b} userId={user.id} blocked={blocks.data?.includes(b.id)}
        blockPending={blocks.loading || !!blocks.error} />
      {b.status === 'completed' ? <ReviewSection booking={b} userId={user.id} /> : (
        ['pending', 'accepted', 'confirmed', 'active'].includes(b.status) && (
          <div className="glass pad stack booking-steps">
            {!MEETING_STEP.includes(b.status) && <p>{t('bd.meet.notYet')}</p>}
            <p>{t('bd.review.afterMeeting')}</p>
          </div>
        )
      )}
      <BookingSafety booking={b} mine={mine} blocks={blocks} onChanged={res.setData} />
    </div>
  );
}

function PaymentSection({ booking, isCustomer, onChanged }: { booking: Booking; isCustomer: boolean; onChanged: () => void }) {
  const payments = useResource((signal) => api.get<Payment[]>(`/payments/bookings/${booking.id}`, { signal }), [booking.id, booking.status]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError>();
  const { latest, key, url, demo, review } = paymentAction(booking, isCustomer, payments.data);
  const refresh = () => { setErr(undefined); payments.reload(); onChanged(); };
  const pay = async () => {
    if (!key || busy) return;
    setBusy(true);
    setErr(undefined);
    try {
      const p = await api.post<Payment>(`/payments/bookings/${booking.id}`, undefined, { headers: { 'Idempotency-Key': key } });
      payments.setData(withPayment(payments.data, p));
    } catch (error) {
      const e = error instanceof ApiError ? error : new ApiError(0, 'network_error');
      setErr(e);
      if (e.status === 409) { payments.reload(); onChanged(); }
    } finally {
      setBusy(false);
    }
  };
  if (!payments.loading && !payments.error && !latest && ['cancelled', 'expired'].includes(booking.status)) return null;
  return (
    <section className="glass pad stack" aria-labelledby="bd-pay-h">
      <div className="spread">
        <h2 id="bd-pay-h">{t('bd.pay.title')}</h2>
        {latest?.is_demo && <span className="tag">{t('demoPay.badge')}</span>}
      </div>
      {payments.loading ? <Loading /> : payments.error ? (
        <ErrorState error={payments.error} onRetry={payments.reload} />
      ) : (
        <>
          {latest && PAYMENT_STATUS.includes(latest.status) && (
            <p role="status">{t('bd.pay.status', { status: t(`payment.status.${latest.status}` as Key) })}</p>
          )}
          {review && <p className="banner">{t(review)}</p>}
          {booking.status === 'accepted' && (
            <>
              {!isCustomer ? <p className="muted">{t('bd.pay.customerOnly')}</p> : (
                <>
                  {key && <p className="hint">{t('bd.pay.note')}</p>}
                  {url && <p className="banner">{t(demo ? 'demoPay.note' : 'bd.pay.waiting')}</p>}
                  <div className="row">
                    {url && (demo
                      ? <Link className="btn" to={`/demo-pay/${demo}`}>{t('bd.pay.open')}</Link>
                      : <a className="btn" href={url} rel="noreferrer">{t('bd.pay.open')}</a>)}
                    {key && <button className="btn" disabled={busy} onClick={() => void pay()}>
                      {busy && <span className="spinner" aria-hidden="true" />}
                      {t(latest?.status === 'failed' ? 'bd.pay.retry' : 'bd.pay.button')}
                    </button>}
                  </div>
                </>
              )}
              {(latest || !key) && <button className="btn ghost" disabled={busy} onClick={refresh}>{t('bd.pay.refresh')}</button>}
            </>
          )}
          {booking.status === 'pending' && <p className="muted">{t('bd.pay.notNow')}</p>}
          {!latest && ['confirmed', 'active', 'completed'].includes(booking.status) && <p className="muted">{t('bd.pay.noRecords')}</p>}
        </>
      )}
      {/* 503 = provider/config unavailable: shown as such, never as "declined". */}
      {err && <p className={err.unavailable ? 'banner' : 'err'} role="alert">{err.message}</p>}
    </section>
  );
}

function MeetingSection({ booking, onChanged }: { booking: Booking; onChanged: () => void }) {
  const state = useResource(
    (signal) => api.get<Meeting>(`/meetings/bookings/${booking.id}`, { signal }),
    [booking.id, booking.status],
  );
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [ended, setEnded] = useState(false);
  const act = async (step: 'check-in' | 'start' | 'end') => {
    setBusy(true);
    try {
      const next = await api.post<Meeting>(`/meetings/bookings/${booking.id}/${step}`);
      state.setData(next);
      if (step === 'end') setEnded(true);
    } catch (error) {
      toast.push('bad', error instanceof ApiError ? error.message : t('common.actionFailed'));
    } finally {
      setBusy(false);
    }
  };
  const m = state.data;
  const status = m?.booking_status ?? booking.status;
  useEffect(() => {
    if (!state.loading && !state.error && status !== booking.status) onChanged();
  }, [booking.status, onChanged, state.error, state.loading, status]);
  return (
    <section className="glass pad stack" aria-labelledby="bd-meet-h">
      <h2 id="bd-meet-h">{t('bd.meet.title')}</h2>
      {state.error && !state.loading ? (
        <ErrorState error={state.error} onRetry={state.reload} />
      ) : !m || state.error ? (
        <Loading rows={1} />
      ) : (
        <>
          <p className="hint">{t('bd.meet.note')}</p>
          <p role="status">{t('bd.meet.arrived', { n: m.arrived_count })}</p>
          <div className="row">
            {status === 'confirmed' && (
              <>
                <button className="btn" disabled={busy || state.loading} onClick={() => void act('check-in')}>{t('bd.meet.checkIn')}</button>
                <button className="btn ghost" disabled={busy || state.loading || m.arrived_count < 2} onClick={() => void act('start')}>{t('bd.meet.start')}</button>
              </>
            )}
            {status === 'active' && (
              <button className="btn" disabled={busy || state.loading || ended} onClick={() => void act('end')}>{t('bd.meet.end')}</button>
            )}
            {MEETING_STEP.includes(status) && (
              <button type="button" className="btn ghost" disabled={busy || state.loading} onClick={state.reload}>{t('bd.meet.refresh')}</button>
            )}
          </div>
          {ended && <p className="hint">{t('bd.meet.ended')}</p>}
        </>
      )}
    </section>
  );
}

function ReviewSection({ booking, userId }: { booking: Booking; userId: string }) {
  const res = useResource(
    (signal) => api.get<Review[]>(`/reviews/bookings/${booking.id}`, { signal }),
    [booking.id],
  );
  const toast = useToast();
  const ratingName = useId();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const mine = res.data?.find((r) => r.reviewer_id === userId);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!stars) return;
    setBusy(true);
    try {
      const r = await api.post<Review>(`/reviews/bookings/${booking.id}`, { stars, comment: comment.trim(), tags: [] });
      res.setData([...(res.data ?? []), r]);
      toast.push('ok', t('bd.review.sent'));
    } catch (error) {
      toast.push('bad', error instanceof ApiError ? error.message : t('common.actionFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="glass pad stack" aria-labelledby="bd-rev-h">
      <h2 id="bd-rev-h">{t('bd.review.title')}</h2>
      {res.loading ? <Loading rows={1} /> : res.error ? (
        <ErrorState error={res.error} onRetry={res.reload} />
      ) : mine ? (
        <p>{t('bd.review.yours', { n: mine.stars })}</p>
      ) : (
        <form className="stack" onSubmit={send} noValidate>
          <div role="radiogroup" aria-label={t('bd.review.stars')} className="stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n}>
                <input
                  type="radio" name={ratingName} value={n} checked={stars === n} className="sr-only"
                  aria-label={t('bd.review.starsAria', { n })} onChange={() => setStars(n)}
                />
                <span aria-hidden="true" className={`star${n <= stars ? ' on' : ''}`}>★</span>
              </label>
            ))}
          </div>
          {touched && !stars && <p className="err" role="alert">{t('bd.review.pick')}</p>}
          <TextArea label={t('bd.review.comment')} rows={3} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} />
          <div><button className="btn" disabled={busy}>{t('bd.review.send')}</button></div>
        </form>
      )}
    </section>
  );
}
