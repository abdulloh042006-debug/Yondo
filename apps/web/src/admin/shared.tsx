import { useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { t, type Key } from '../i18n';
import { shortId } from '../lib/format';

export { PAGE_SIZE, Pager } from '../ui/Pager';

export function AdminLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const links = [
    ['/admin', 'admin.nav.overview', true],
    ['/admin/applications', 'admin.nav.applications', false],
    ['/admin/safety', 'admin.nav.safety', false],
    ['/admin/users', 'admin.nav.users', false],
    ['/admin/support', 'admin.nav.support', false],
    ['/admin/deletions', 'admin.nav.deletions', false],
    ['/admin/bookings', 'nav.bookings', false],
    ['/admin/payments', 'admin.nav.payments', false],
    ['/admin/audit', 'admin.nav.audit', false],
  ] as const satisfies ReadonlyArray<readonly [string, Key, boolean]>;
  const active = links.find(([path, , end]) => pathname === path || (!end && pathname.startsWith(path + '/')));
  return (
    <div className="admin-layout">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>{t('admin.title')}</h1>
        <span className="tag warn">{t('admin.serverNote')}</span>
      </div>
      <nav className="admin-menu" aria-label={t('admin.navAria')}>
        <select className="input" aria-label={t('admin.navAria')} value={active?.[0] ?? '/admin'}
          onChange={(event) => navigate(event.target.value)}>
          {links.map(([to, key]) => <option key={to} value={to}>{t(key)}</option>)}
        </select>
      </nav>
      <nav className="glass-bar admin-nav" aria-label={t('admin.navAria')}>
        {links.map(([to, labelKey, end]) => (
          <NavLink key={to} to={to} end={end}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="admin-pill" className="nav-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                {t(labelKey)}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
}

export function Id({ value }: { value: string }) {
  const [full, setFull] = useState(false);
  return (
    <button className="mono" aria-expanded={full} title={t('admin.idShowFull')} onClick={() => setFull((f) => !f)}>
      {full ? value : shortId(value)}
    </button>
  );
}

/** Keep long IDs and references legible without expanding the page; keyboard users can scroll the region. */
export function AdminTable({ label, children }: { label: Key; children: ReactNode }) {
  return (
    <div className="glass table-wrap" role="region" aria-label={t(label)} tabIndex={0}>
      <table className="data" role="table">{children}</table>
    </div>
  );
}
