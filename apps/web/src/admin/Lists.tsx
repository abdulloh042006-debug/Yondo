import { useState } from 'react';
import { api, type Schemas } from '../api/client';
import { t, type Key } from '../i18n';
import { formatInstant } from '../lib/format';
import { BOOKING_STATUS } from '../lib/labels';
import { useResource } from '../lib/useResource';
import { Empty, ErrorState, Loading, StatusTag } from '../ui/feedback';
import { Select } from '../ui/form';
import { AdminTable, Id, PAGE_SIZE, Pager } from './shared';

export function AdminBookings() {
  const [offset, setOffset] = useState(0);
  const res = useResource((signal) => api.get<Schemas['AdminBookingRead'][]>('/admin/bookings', { query: { limit: PAGE_SIZE + 1, offset }, signal }), [offset]);
  return (
    <div className="stack" style={{ gap: 16 }}>
      <p className="banner">{t('admin.bookings.banner')}</p>
      {res.loading && !res.data ? <Loading /> : res.error ? <ErrorState error={res.error} onRetry={res.reload} /> : !res.data?.length ? <Empty title={t('admin.bookings.none')} /> : (
        <AdminTable label="nav.bookings">
            <thead><tr><th>ID</th><th>{t('admin.col.status')}</th><th>{t('admin.col.created')}</th></tr></thead>
            <tbody>{res.data.slice(0, PAGE_SIZE).map((b) => <tr key={b.id}><td data-label="ID"><Id value={b.id} /></td><td data-label={t('admin.col.status')}><StatusTag map={BOOKING_STATUS} value={b.status} /></td><td data-label={t('admin.col.created')}>{formatInstant(b.created_at)}</td></tr>)}</tbody>
          </AdminTable>
      )}
      {res.data && <Pager offset={offset} received={res.data.length} onChange={setOffset} />}
    </div>
  );
}

const ACTIONS = [
  ['', 'discovery.all'],
  ['account_status', 'admin.audit.account_status'],
  ['companion_application', 'studio.app.title'],
  ['companion_content', 'studio.status.content'],
  ['safety_report', 'admin.audit.safety_report'],
  ['safety_sos', 'admin.audit.safety_sos'],
  ['support_reply', 'admin.audit.support_reply'],
  ['account_erased', 'admin.audit.account_erased'],
  ['manual_payment', 'admin.audit.manual_payment'],
] as const satisfies ReadonlyArray<readonly [string, Key]>;

export function AuditLog() {
  const [offset, setOffset] = useState(0);
  const [prefix, setPrefix] = useState('');
  const res = useResource(
    (signal) => api.get<Schemas['AdminAuditRead'][]>('/admin/audit-events', { query: { limit: PAGE_SIZE + 1, offset, action_prefix: prefix || undefined }, signal }),
    [offset, prefix],
  );
  return (
    <div className="stack" style={{ gap: 16 }}>
      <p className="banner">{t('admin.audit.banner')}</p>
      <div style={{ maxWidth: 280 }}>
        <Select label={t('admin.audit.type')} value={prefix} onChange={(e) => { setOffset(0); setPrefix(e.target.value); }}>
          {ACTIONS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
        </Select>
      </div>
      {res.loading && !res.data ? <Loading /> : res.error ? <ErrorState error={res.error} onRetry={res.reload} /> : !res.data?.length ? <Empty title={t('admin.audit.none')} /> : (
        <AdminTable label="admin.nav.audit">
            <thead><tr><th>{t('common.time')}</th><th>{t('admin.col.action')}</th><th>{t('role.admin')}</th><th>{t('admin.col.target')}</th><th>{t('admin.col.reason')}</th></tr></thead>
            <tbody>{res.data.slice(0, PAGE_SIZE).map((e) => (
              <tr key={e.id}><td data-label={t('common.time')}>{formatInstant(e.created_at)}</td><td data-label={t('admin.col.action')} className="mono">{e.action}</td><td data-label={t('role.admin')}><Id value={e.admin_id} /></td><td data-label={t('admin.col.target')}><Id value={e.target_id} /></td><td data-label={t('admin.col.reason')}>{e.reason}</td></tr>
            ))}</tbody>
          </AdminTable>
      )}
      {res.data && <Pager offset={offset} received={res.data.length} onChange={setOffset} />}
    </div>
  );
}
