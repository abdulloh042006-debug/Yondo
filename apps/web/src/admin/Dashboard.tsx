import { Link } from 'react-router-dom';
import { api, type Schemas } from '../api/client';
import { t } from '../i18n';
import { useResource } from '../lib/useResource';
import { ErrorState, Loading } from '../ui/feedback';
import { Counter, Item } from '../ui/motion';

type Summary = Schemas['AdminSummary'];
type SafetySummary = { open_reports: number; unacknowledged_sos: number; emergency_dispatch_configured: boolean };

export function Dashboard() {
  const summary = useResource((signal) => api.get<Summary>('/admin/summary', { signal }), []);
  const safety = useResource((signal) => api.get<SafetySummary>('/admin/safety/summary', { signal }), []);
  const err = summary.error ?? safety.error;
  if (summary.loading || safety.loading) return <Loading rows={2} />;
  if (err) return <ErrorState error={err} onRetry={() => { summary.reload(); safety.reload(); }} />;
  if (!summary.data || !safety.data) return null;
  const tiles: { label: string; value: number; to?: string }[] = [
    { label: t('admin.dash.apps'), value: summary.data.submitted_applications, to: '/admin/applications?status=submitted' },
    { label: t('admin.dash.content'), value: summary.data.pending_profiles, to: '/admin/applications?content_status=pending' },
    { label: t('admin.dash.reports'), value: safety.data.open_reports, to: '/admin/safety' },
    { label: t('admin.dash.sos'), value: safety.data.unacknowledged_sos, to: '/admin/safety?tab=sos' },
    { label: t('admin.nav.users'), value: summary.data.users, to: '/admin/users' },
    { label: t('nav.bookings'), value: summary.data.bookings, to: '/admin/bookings' },
    { label: t('admin.dash.payments'), value: summary.data.payments },
  ];
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="admin-totals">
        {tiles.map((tile, i) => {
          const content = <><Counter value={tile.value} /><span>{tile.label}</span></>;
          return (
            <Item key={tile.label} index={i}>
              {tile.to ? (
                <Link to={tile.to} className="glass stat spot">
                  {content}
                  <span className="stat-arrow" aria-hidden="true">→</span>
                </Link>
              ) : <div className="glass stat">{content}</div>}
            </Item>
          );
        })}
      </div>
      <div className="banner">
        {t('admin.dash.banner')}
        {safety.data && !safety.data.emergency_dispatch_configured ? t('admin.dash.dispatchOff') : ''}.
      </div>
      <div className="glass pad stack">
        <h2>{t('admin.dash.manualTitle')}</h2>
        <p className="muted">{t('admin.dash.manualBody')}</p>
        <Link to="/admin/payments">{t('admin.nav.payments')}</Link>
      </div>
      <div className="glass pad stack">
        <h2>{t('admin.dash.unconnected')}</h2>
        <p className="muted">{t('admin.dash.unconnectedBody')}</p>
      </div>
    </div>
  );
}
