import { Link, useSearchParams } from 'react-router-dom';
import { api, type Schemas } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n';
import { formatInterval, formatMoney } from '../lib/format';
import { BOOKING_STATUS, roleLabel, serviceLabel } from '../lib/labels';
import { useResource } from '../lib/useResource';
import { Empty, ErrorState, Loading, StatusTag } from '../ui/feedback';
import { Item } from '../ui/motion';
import { Pager } from '../ui/Pager';
import { ServiceIcon } from '../ui/ServiceIcon';

const PAGE_SIZE = 50;
type Booking = Schemas['BookingResponse'];

export function Bookings() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const start = Number(params.get('offset'));
  const offset = Number.isSafeInteger(start) && start > 0 && start % PAGE_SIZE === 0 ? start : 0;
  const changePage = (next: number) => {
    setParams(next ? { offset: String(next) } : {}, { replace: true });
    document.getElementById('bookings-title')?.focus();
  };
  const res = useResource((signal) => api.get<Booking[]>('/bookings', {
    query: { limit: PAGE_SIZE + 1, offset }, signal,
  }), [user?.id, offset]);

  return (
    <div className="stack bookings-page">
      <h1 id="bookings-title" tabIndex={-1}>{t('bookings.title')}</h1>
      {res.loading ? <Loading /> : res.error ? <ErrorState error={res.error} onRetry={res.reload} /> : !res.data?.length ? (
        <Empty icon="cal" title={t('bookings.empty')} action={offset ? undefined : <Link className="btn" to="/">{t('bookings.find')}</Link>}>
          {!offset && t('bookings.emptyBody')}
        </Empty>
      ) : (
        <div className="booking-list">
          {res.data.slice(0, PAGE_SIZE).map((b, i) => (
            <Item key={b.id} index={i}>
              <article>
                <Link className="glass booking-link" to={`/bookings/${b.id}`}>
                  <div className="spread">
                    <h2 className="booking-service">
                      <span><ServiceIcon code={b.service_code} size={20} /></span>{serviceLabel(b.service_code)}
                    </h2>
                    <StatusTag map={BOOKING_STATUS} value={b.status} />
                  </div>
                  <p className="booking-time">
                    {formatInterval(b.starts_at, b.ends_at)} <span>· {t('common.minutesShort', { n: b.duration_minutes })}</span>
                  </p>
                  <p className="muted">{b.meeting_place}</p>
                  <div className="spread booking-meta">
                    <span>{roleLabel(b.customer_id === user?.id ? 'customer' : 'companion')}</span>
                    <strong>{formatMoney(b.price_minor, b.currency)}</strong>
                    <span className="sr-only">{t('bd.open')}</span>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <path d="m9 5 7 7-7 7" />
                    </svg>
                  </div>
                </Link>
              </article>
            </Item>
          ))}
        </div>
      )}
      {res.data && <Pager offset={offset} pageSize={PAGE_SIZE} received={res.data.length} onChange={changePage} />}
      {!!res.data?.length && <p className="hint booking-note">{t('bookings.banner')}</p>}
    </div>
  );
}
