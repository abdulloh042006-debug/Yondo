import { Pager } from '../ui/Pager';
import { AppBar } from '../ui/AppBar';
import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { api, type Schemas } from '../api/client';
import { hasKey, t } from '../i18n';
import { formatInstant } from '../lib/format';
import type { UnreadNotifications } from '../lib/useUnreadNotifications';
import { useResource } from '../lib/useResource';
import { Empty, ErrorState, Loading, useToast } from '../ui/feedback';

const PAGE_SIZE = 50;

type Notice = Schemas['NotificationRead'];

const kindLabel = (kind: string) => {
  const key = `notif.kind.${kind}`;
  return hasKey(key) ? t(key) : t('notif.generic');
};

export function Notifications() {
  const [offset, setOffset] = useState(0);
  const res = useResource(
    (signal) => api.get<Notice[]>('/notifications', { query: { limit: PAGE_SIZE + 1, offset }, signal }),
    [offset],
  );
  const toast = useToast();
  const { count, refresh } = useOutletContext<UnreadNotifications>();
  const [reading, setReading] = useState(false);
  const [pending, setPending] = useState<ReadonlySet<string>>(() => new Set());
  // A visible unread row is a fallback only while the total is unavailable.
  const hasUnread = count === null ? !!res.data?.some((n) => !n.read_at) : count > 0;
  const markRead = async (n: Notice) => {
    if (n.read_at || pending.has(n.id)) return;
    setPending((ids) => new Set(ids).add(n.id));
    try {
      await api.post(`/notifications/${n.id}/read`);
      res.reload();
      await refresh();
    } catch {
      toast.push('bad', t('notif.readError'));
    } finally {
      setPending((ids) => {
        const next = new Set(ids);
        next.delete(n.id);
        return next;
      });
    }
  };
  const readAll = async () => {
    if (reading) return;
    setReading(true);
    try {
      await api.post('/notifications/read-all');
      res.reload();
      await refresh();
    } catch {
      toast.push('bad', t('common.actionFailed'));
    } finally {
      setReading(false);
    }
  };
  return (
    <div className="stack notifications-page" style={{ gap: 20, maxWidth: 760, margin: '0 auto', width: '100%' }}>
      <AppBar
        back="/account"
        title={t('nav.notifications')}
        actions={hasUnread && <button type="button" className="btn ghost sm" disabled={reading} onClick={() => void readAll()}>{t('notif.readAll')}</button>}
      />
      {res.loading && !res.data ? (
        <Loading />
      ) : res.error ? (
        <ErrorState error={res.error} onRetry={res.reload} />
      ) : !res.data?.length ? (
        <Empty icon="bell" title={t('notif.empty')} action={!offset && <Link className="btn" to="/bookings">{t('nav.bookings')}</Link>}>
          {!offset && t('notif.emptyBody')}
        </Empty>
      ) : (
        <ul className="plain-list glass pad">
          {res.data.slice(0, PAGE_SIZE).map((n) => (
            <li key={n.id}>
              <div className="spread">
                <span className="stack" style={{ gap: 2 }}>
                  <b>{kindLabel(n.kind)} {!n.read_at && <span className="tag warn">{t('notif.new')}</span>}</b>
                  <span className="hint">{formatInstant(n.created_at)}</span>
                </span>
                {n.booking_id ? (
                  <Link className="btn sm ghost" to={`/bookings/${n.booking_id}`} onClick={() => void markRead(n)}>{t('notif.open')}</Link>
                ) : !n.read_at && (
                  <button type="button" className="btn sm ghost" disabled={reading || pending.has(n.id)}
                    onClick={() => void markRead(n)}>{t('notif.read')}</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {res.data && <Pager offset={offset} pageSize={PAGE_SIZE} received={res.data.length} onChange={setOffset} />}
    </div>
  );
}
