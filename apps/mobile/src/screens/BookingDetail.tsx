import { useState } from 'react';
import { Linking } from 'react-native';

import { ApiError, api, errorText, type Schemas } from '../api';
import { paymentAction, withPayment } from '../../../web/src/lib/payment';
import { useAuth } from '../auth';
import { useNav } from '../nav';
import { BOOKING_STATUS, REPORT_CATEGORY, formatInstant, formatMoney, roleLabel, serviceLabel, t, type Key } from '../shared';
import { Banner, Button, Card, Chip, ChipGroup, ErrorText, Field, H1, H2, Loading, P, Row, Screen, Sheet, Tag, useConfirm, AppBar } from '../ui';
import { useResource } from '../useResource';
import { ATTENTION, type Booking } from './Bookings';
import { SosButton } from './Sos';

type Payment = Schemas['PaymentResponse'];
const PAYMENT_STATUS = ['creating', 'pending', 'succeeded', 'failed'];

export function BookingDetailScreen({ id }: { id: string }) {
  const nav = useNav();
  const { user } = useAuth();
  const res = useResource(() => api.get<Booking>(`/bookings/${id}`), [id]);
  const blocked = useResource(() => api.get<string[]>('/safety/blocked-bookings', { query: { booking_id: id } }), [id]);
  const confirm = useConfirm();
  const [reporting, setReporting] = useState(false);
  const [notice, setNotice] = useState<string>();
  const b = res.data;
  if (res.loading && !b) return <Screen><Loading /></Screen>;
  if (!b) {
    return (
      <Screen>
        <H1>{res.error instanceof ApiError && res.error.status === 404 ? t('bd.notFound') : t('common.failedTitle')}</H1>
        <P muted>{errorText(res.error)}</P>
        <Button kind="ghost" label={t('bd.back')} onPress={nav.back} />
      </Screen>
    );
  }
  const mine = b.customer_id === user?.id; // the customer side of this booking
  const isCompanion = !!user?.roles.includes('companion');
  const isBlocked = !!blocked.data?.includes(b.id);
  const act = (kind: 'accept' | 'decline' | 'cancel') =>
    confirm.ask({
      title: t(`bookings.${kind}.title` as Key),
      body: t(`bookings.${kind}.body` as Key),
      confirm: t(`bookings.${kind}.confirm` as Key),
      run: async () => {
        await api.post(`/bookings/${b.id}/${kind}`, kind === 'accept' ? undefined : { reason: '' });
        setNotice(t(`bookings.${kind}.done` as Key));
        res.reload();
      },
    });
  const toggleBlock = () =>
    isBlocked
      ? void api.del(`/safety/bookings/${b.id}/block`).then(() => { setNotice(t('block.undone')); blocked.reload(); }, (e) => setNotice(errorText(e)))
      : confirm.ask({
          title: t('block.title'),
          body: t('block.body'),
          confirm: t('block.action'),
          run: async () => {
            await api.put(`/safety/bookings/${b.id}/block`);
            setNotice(t('block.done'));
            blocked.reload();
          },
        });

  return (
    <Screen>
      <AppBar title={t('bd.title')} onBack={nav.back} />
      <Row>
        <Tag text={BOOKING_STATUS[b.status]?.label ?? b.status} attention={ATTENTION.has(b.status)} />
        {isBlocked && <Tag text={t('block.blockedTag')} attention />}
      </Row>
      <Card>
        <P>{serviceLabel(b.service_code)}</P>
        <P muted>{`${t('common.time')}: ${formatInstant(b.starts_at)} — ${formatInstant(b.ends_at)} (${t('common.minutesShort', { n: b.duration_minutes })})`}</P>
        <P muted>{`${t('common.place')}: ${b.meeting_place}`}</P>
        <P muted>{`${t('common.price')}: ${formatMoney(b.price_minor, b.currency)}`}</P>
        <P muted>{`${t('bookings.yourRole')}: ${roleLabel(mine ? 'customer' : 'companion')}`}</P>
      </Card>
      {notice && <Banner text={notice} />}
      <PaymentSection key={b.id} booking={b} isCustomer={mine} onChanged={res.reload} />
      <Row>
        {isCompanion && !mine && b.status === 'pending' && (
          <>
            <Button small label={t('bookings.accept.confirm')} onPress={() => act('accept')} />
            <Button small kind="ghost" label={t('bookings.decline.confirm')} onPress={() => act('decline')} />
          </>
        )}
        {['pending', 'accepted', 'confirmed'].includes(b.status) && (
          <Button small kind="ghost" label={t('bookings.cancel.confirm')} onPress={() => act('cancel')} />
        )}
        <Button small kind="ghost" label={t('reportForm.action')} onPress={() => setReporting(true)} />
        {blocked.error ? <>
          <ErrorText text={errorText(blocked.error)} />
          <Button small kind="ghost" label={t('common.retry')} onPress={blocked.reload} />
        </> : <Button small kind="ghost" disabled={blocked.loading || !blocked.data}
          label={isBlocked ? t('block.undo') : t('block.action')} onPress={toggleBlock} />}
        {(b.status === 'confirmed' || b.status === 'active') && <SosButton />}
      </Row>
      <P muted>{t('mobile.webOnly')}</P>
      {confirm.element}
      {reporting && <ReportSheet bookingId={b.id} aboutCompanion={mine} onClose={(sent) => { setReporting(false); if (sent) setNotice(t('reportForm.sent')); }} />}
    </Screen>
  );
}

/** Pay only when the booking is `accepted`; one Idempotency-Key per attempt. 503 = unavailable, not declined. */
function PaymentSection({ booking, isCustomer, onChanged }: { booking: Booking; isCustomer: boolean; onChanged: () => void }) {
  const payments = useResource(() => api.get<Payment[]>(`/payments/bookings/${booking.id}`), [booking.id, booking.status]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError>();
  const { latest, key, url, demo, review } = paymentAction(booking, isCustomer, payments.data);
  const [simulating, setSimulating] = useState(false);
  const refresh = () => { setErr(undefined); payments.reload(); onChanged(); };
  const decide = async (outcome: 'succeed' | 'fail') => {
    if (!demo || busy) return;
    setBusy(true);
    try {
      await api.post(`/demo-pay/${demo}/${outcome}`);
      refresh();
    } catch (e) {
      setErr(e instanceof ApiError ? e : new ApiError(0, 'network_error'));
      payments.reload();
      onChanged();
    } finally {
      setSimulating(false);
      setBusy(false);
    }
  };
  const pay = async () => {
    if (!key || busy) return;
    setBusy(true);
    setErr(undefined);
    try {
      const p = await api.post<Payment>(`/payments/bookings/${booking.id}`, undefined, { headers: { 'Idempotency-Key': key } });
      payments.setData(withPayment(payments.data, p));
    } catch (e) {
      const error = e instanceof ApiError ? e : new ApiError(0, 'network_error');
      setErr(error);
      if (error.status === 409) { payments.reload(); onChanged(); }
    } finally {
      setBusy(false);
    }
  };
  if (!payments.loading && !payments.error && !latest && ['cancelled', 'expired'].includes(booking.status)) return null;
  return (
    <Card>
      <H2>{t('bd.pay.title')}</H2>
      {payments.loading ? <Loading /> : payments.error ? (
        <>
          <ErrorText text={errorText(payments.error)} />
          <Button label={t('common.retry')} onPress={payments.reload} />
        </>
      ) : (
        <>
          {latest?.is_demo && <P muted>{t('demoPay.badge')}</P>}
          {latest && PAYMENT_STATUS.includes(latest.status) && (
            <P>{t('bd.pay.status', { status: t(`payment.status.${latest.status}` as Key) })}</P>
          )}
          {review && <Banner text={t(review)} />}
          {booking.status === 'accepted' && (
            <>
              {!isCustomer && <P muted>{t('bd.pay.customerOnly')}</P>}
              {key && (
                <>
                  <P muted>{t('bd.pay.note')}</P>
                  <Button label={t(latest?.status === 'failed' ? 'bd.pay.retry' : 'bd.pay.button')} busy={busy} onPress={() => void pay()} />
                </>
              )}
              {url && (
                <>
                  <Banner text={t(demo ? 'demoPay.note' : 'bd.pay.waiting')} />
                  <Button label={t('bd.pay.open')} onPress={() => demo ? setSimulating(true)
                    : void Linking.openURL(url).catch(() => setErr(new ApiError(0, 'network_error')))} />
                </>
              )}
              {(latest || !key) && <Button kind="ghost" label={t('bd.pay.refresh')} onPress={refresh} disabled={busy} />}
            </>
          )}
          {booking.status === 'pending' && <P muted>{t('bd.pay.notNow')}</P>}
          {!latest && ['confirmed', 'active', 'completed'].includes(booking.status) && <P muted>{t('bd.pay.noRecords')}</P>}
          {demo && latest && (
            <Sheet open={simulating} title={t('demoPay.title')} onClose={() => !busy && setSimulating(false)}>
              <Banner text={t('demoPay.note')} />
              <P>{t('demoPay.amount', { amount: formatMoney(latest.amount_minor, latest.currency) })}</P>
              <Button label={t('demoPay.confirm')} busy={busy} onPress={() => void decide('succeed')} />
              <Button label={t('demoPay.reject')} kind="ghost" disabled={busy} onPress={() => void decide('fail')} />
            </Sheet>
          )}
        </>
      )}
      {err && (err.unavailable ? <Banner text={err.message} /> : <ErrorText text={err.message} />)}
    </Card>
  );
}

type Category = Schemas['ReportWrite']['category'];
const CATEGORIES = Object.keys(REPORT_CATEGORY) as Category[];

/** Reports go through `booking_id`: the server derives the other side; the app never sees their user id. */
function ReportSheet({ bookingId, aboutCompanion, onClose }: { bookingId: string; aboutCompanion: boolean; onClose: (sent: boolean) => void }) {
  const [category, setCategory] = useState<Category>('other');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const send = async () => {
    if (!description.trim()) return setErr(t('reportForm.descriptionRequired'));
    setBusy(true);
    setErr(undefined);
    try {
      await api.post('/safety/reports', { booking_id: bookingId, category, description: description.trim() });
      onClose(true);
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Sheet open title={t('reportForm.action')} onClose={() => !busy && onClose(false)}>
      <P muted>{aboutCompanion ? t('reportForm.aboutCompanion') : t('reportForm.aboutCustomer')}</P>
      <P>{t('reportForm.category')}</P>
      <ChipGroup label={t('reportForm.category')}>
        {CATEGORIES.map((c) => (
          <Chip key={c} label={REPORT_CATEGORY[c]} selected={c === category} onPress={() => setCategory(c)} />
        ))}
      </ChipGroup>
      <Field label={t('reportForm.description')} value={description} onChangeText={setDescription} multiline maxLength={2000} style={{ minHeight: 96, textAlignVertical: 'top' }} />
      <Banner text={t('reportForm.note')} />
      {err && <ErrorText text={err} />}
      <Row>
        <Button kind="ghost" label={t('common.cancel')} disabled={busy} onPress={() => onClose(false)} />
        <Button label={t('reportForm.send')} busy={busy} onPress={() => void send()} />
      </Row>
    </Sheet>
  );
}
