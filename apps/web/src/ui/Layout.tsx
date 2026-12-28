import { motion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { IntroHost, introReady } from './Intro';
import { ErrorState } from './feedback';
import { ICONS } from './icons';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n';
import { ConsentGate } from './Consent';
import { PasswordSetupGate } from '../auth/PasswordSetup';
import { needsAccountSetup } from '../lib/accountSetup';
import { PageTransition } from './motion';
import { ShockwaveDock } from './ShockwaveDock';
import { useUnreadNotifications } from '../lib/useUnreadNotifications';

const Icon = ({ d }: { d: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** Carrot dot (graphic only, no text) on the Profil item while notifications are unread. */
function UnreadDot() {
  return (
    <>
      <span className="unread-dot" aria-hidden="true" />
      <span className="sr-only">{t('nav.unread')}</span>
    </>
  );
}

/** Official Yondo symbol (design-prototype/brand/logo): two converging lines, ink + the single accent node. */
function BrandMark() {
  return (
    <svg className="brand-mark" width="30" height="30" viewBox="0 0 64 64" aria-hidden="true">
      <g stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="9">
        <path d="M16 15 28 34Q31 38 32 40M48 15 36 34Q33 38 32 40M32 40v17" />
      </g>
      <circle cx="16" cy="15" r="9" fill="currentColor" />
      <circle cx="48" cy="15" r="9" fill="#E8501A" />
    </svg>
  );
}

function Pill() {
  return (
    <motion.span
      layoutId="nav-pill"
      className="nav-pill"
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
    />
  );
}

export function Layout() {
  const { user, state, logout, reload } = useAuth();
  useEffect(() => {
    if (state.status === 'unavailable') introReady();
  }, [state.status]);
  const location = useLocation();
  const setup = needsAccountSetup(user);
  // Signed-in navigation reaches Help and legal pages through Settings.
  // Keep public and setup routes connected even if the account is gated.
  const showFooter = !user || setup || ['/terms', '/privacy'].includes(location.pathname);
  const task = setup || /^\/(bookings|demo-pay|pay)\/[^/]+\/?$/.test(location.pathname);
  const previousPath = useRef(location.pathname);
  useLayoutEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    if (location.hash) return;
    // A route opened at the bottom of a list should start at its own heading.
    // Keep query changes (e.g. discovery filters) and focused fields undisturbed.
    if (window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' });
    if (!document.activeElement?.matches('input, textarea, select, [contenteditable]')) {
      document.getElementById('main')?.focus({ preventScroll: true });
    }
  }, [location.pathname, location.hash]);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const unread = useUnreadNotifications();
  const items = [
    { to: '/', label: t('nav.discover'), icon: ICONS.home, end: true },
    ...(user ? [{ to: '/favorites', label: t('nav.favorites'), icon: ICONS.heart, end: false }] : []),
    ...(user ? [{ to: '/bookings', label: t('nav.bookings'), icon: ICONS.cal, end: false }] : []),
    { to: user ? '/account' : '/login', label: user ? t('nav.profile') : t('nav.login'), icon: ICONS.user, end: false, dot: Boolean(user) && (unread.count ?? 0) > 0 },
    ...(user?.roles.includes('admin') ? [{ to: '/admin', label: t('nav.admin'), icon: ICONS.shield, end: false }] : []),
  ];
  return (
    <>
      <IntroHost />
      <div className="aurora" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <a href="#main" className="skip-link">
        {t('nav.skip')}
      </a>
      <div className="shell">
        <header className={`glass-bar topbar${scrolled ? ' scrolled' : ''}`}>
          <NavLink to="/" className="brand" aria-label={t('nav.brandHome')}>
            <BrandMark />
            Yondo
          </NavLink>
          {user && !setup && location.pathname === '/' && (
            <NavLink to="/notifications" className="discovery-bell">
              <Icon d={ICONS.bell} />
              <span className="sr-only">{t('nav.notifications')}</span>
              {(unread.count ?? 0) > 0 && <UnreadDot />}
            </NavLink>
          )}
          {!setup && <nav className="topnav" aria-label={t('nav.main')}>
            {items.map((i) => (
              <NavLink key={i.to} to={i.to} end={i.end}>
                {({ isActive }) => (
                  <>
                    {isActive && <Pill />}
                    {i.label}
                    {'dot' in i && i.dot && <UnreadDot />}
                  </>
                )}
              </NavLink>
            ))}
          </nav>}
          {/* Owner, 2026-11-15: the header is the logo and the navigation only. Language is chosen on Kirish and in
              Settings; SOS lives on Help and on confirmed/active bookings (CLAUDE.md S25). */}
        </header>
        <main id="main" className={task ? 'page full-task' : 'page'} tabIndex={-1}>
          <PageTransition key={location.pathname.split('/').slice(0, 2).join('/')}>
            {state.status === 'unavailable' && !['/terms', '/privacy', '/help'].includes(location.pathname) ? (
              <div className="stack">
                <ErrorState error={state.error} onRetry={() => void reload()} />
                <div><button className="btn ghost" onClick={() => void logout()}>{t('account.logout')}</button></div>
              </div>
            ) : (
              <ConsentGate key={user?.id}>
                <PasswordSetupGate>
                  <Outlet context={unread} />
                </PasswordSetupGate>
              </ConsentGate>
            )}
          </PageTransition>
          {state.status === 'loading' && <span className="sr-only">{t('nav.sessionChecking')}</span>}
          {showFooter && <footer className="site-foot">
            <NavLink to="/help">{t('help.title')}</NavLink>
            {!setup && <NavLink to="/settings">{t('settings.title')}</NavLink>}
            <NavLink to="/terms">{t('legal.terms')}</NavLink>
            <NavLink to="/privacy">{t('legal.privacy')}</NavLink>
          </footer>}
        </main>
      </div>
      {!task && <ShockwaveDock
        label={t('nav.mobile')}
        items={items.map((i) => ({ to: i.to, label: i.label, end: i.end, icon: <Icon d={i.icon} />, extra: 'dot' in i && i.dot ? <UnreadDot /> : null }))}
      />}
    </>
  );
}
