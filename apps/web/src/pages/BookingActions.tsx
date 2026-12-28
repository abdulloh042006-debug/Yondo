import { useState } from 'react';
import { api, ApiError, type Schemas } from '../api/client';
import { t } from '../i18n';
import type { Resource } from '../lib/useResource';
import { ConfirmDialog, ErrorState, Loading, useToast } from '../ui/feedback';
import { HoldToConfirm } from '../ui/HoldToConfirm';
import { ReportDialog } from '../ui/ReportDialog';
import { SosButton } from '../ui/Sos';

type Booking = Schemas['BookingResponse'];
type Props = { booking: Booking; onChanged: (booking: Booking) => void };

export function CompanionDecision({ booking, onChanged }: Props) {
  const [decision, setDecision] = useState<'accept' | 'decline'>();
  const toast = useToast();
  return (
    <div className="row booking-decision">
      <button className="btn" onClick={() => setDecision('accept')}>{t('bookings.accept.confirm')}</button>
      <button className="btn ghost" onClick={() => setDecision('decline')}>{t('bookings.decline.confirm')}</button>
      {decision && (
        <ConfirmDialog open danger={decision === 'decline'} title={t(`bookings.${decision}.title`)}
          body={t(`bookings.${decision}.body`)} confirmLabel={t(`bookings.${decision}.confirm`)}
          onClose={() => setDecision(undefined)}
          onConfirm={async () => {
            const next = await api.post<Booking>(`/bookings/${booking.id}/${decision}`, decision === 'decline' ? { reason: '' } : undefined);
            toast.push('ok', t(`bookings.${decision}.done`));
            onChanged(next);
          }} />
      )}
    </div>
  );
}

export function BookingSafety({ booking, mine, blocks, onChanged }: Props & {
  mine: boolean; blocks: Resource<string[]>;
}) {
  const toast = useToast();
  const [reporting, setReporting] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const path = `/safety/bookings/${booking.id}/block`;
  const undo = async () => {
    setUndoing(true);
    try {
      await api.del(path);
      blocks.setData([]);
      toast.push('ok', t('block.undone'));
    } catch (error) {
      toast.push('bad', error instanceof ApiError ? error.message : t('common.actionFailed'));
    } finally {
      setUndoing(false);
    }
  };
  return (
    <>
      <section className="glass pad stack" aria-labelledby="bd-safe-h">
        <h2 id="bd-safe-h">{t('bd.safety.title')}</h2>
        <div className="row booking-safety">
          <button className="btn ghost" onClick={() => setReporting(true)}>{t('reportForm.action')}</button>
          <SosButton className="btn booking-sos" />
        </div>
        {reporting && <ReportDialog bookingId={booking.id} aboutCompanion={mine} onClose={() => setReporting(false)} />}
      </section>
      {['pending', 'accepted', 'confirmed'].includes(booking.status) && (
        <HoldToConfirm key={booking.status} label={t('bookings.cancel.confirm')} yesLabel={t('bookings.cancel.yes')}
          onConfirm={async () => {
            const next = await api.post<Booking>(`/bookings/${booking.id}/cancel`, { reason: '' });
            toast.push('ok', t('bookings.cancel.done'));
            onChanged(next);
          }}>
          <h2>{t('bookings.cancel.title')}</h2>
          <p>{t('bookings.cancel.body')}</p>
        </HoldToConfirm>
      )}
      {blocks.loading ? <Loading rows={1} /> : blocks.error ? (
        <ErrorState error={blocks.error} onRetry={blocks.reload} />
      ) : blocks.data?.includes(booking.id) ? (
        <div className="spread glass pad">
          <span className="tag">{t('block.blockedTag')}</span>
          <button className="btn ghost" disabled={undoing} onClick={() => void undo()}>{t('block.undo')}</button>
        </div>
      ) : (
        <HoldToConfirm label={t('block.action')} yesLabel={t('block.yes')} onConfirm={async () => {
          await api.put(path);
          blocks.setData([booking.id]);
          toast.push('ok', t('block.done'));
        }}>
          <h2>{t('block.title')}</h2>
          <p>{t('block.body')}</p>
        </HoldToConfirm>
      )}
    </>
  );
}
