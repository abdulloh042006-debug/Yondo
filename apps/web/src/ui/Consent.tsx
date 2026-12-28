import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api, ApiError, type Schemas } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n';
import { acceptLegal } from '../legal/consent';
import { validConsentList } from '../legal/versions';
import { useResource } from '../lib/useResource';
import { Loading, ErrorState } from './feedback';
import { introReady } from './Intro';

/** Explicit, unticked-by-default consent box with links to both documents. */
export function ConsentCheck({ checked, onChange, error }: { checked: boolean; onChange: (v: boolean) => void; error?: string }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <label className="consent">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-invalid={!!error} />
        <span>{t('legal.agree')}</span>
      </label>
      <p className="hint consent-links">
        <Link to="/terms" target="_blank" rel="noopener">{t('legal.terms')}</Link>
        <Link to="/privacy" target="_blank" rel="noopener">{t('legal.privacy')}</Link>
      </p>
      {error && <p className="err" role="alert">{error}</p>}
    </div>
  );
}

/**
 * Signed-in users must have accepted the current versions before using the app (e.g. after a document
 * update). The documents themselves stay readable.
 */
export function ConsentGate({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  // Keep the support page and the age screen reachable even when the consent service is offline.
  const check = !!user && !user.age_restricted && (user.password_setup_required || !!user.date_of_birth)
    && !['/terms', '/privacy', '/help'].includes(location.pathname);
  const res = useResource(
    (signal) => (check ? api.get<Schemas['ConsentState']>('/account/consents', { signal }) : Promise.resolve(null)),
    [user?.id, check, user?.password_setup_required],
  );
  const [agree, setAgree] = useState(false);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string>();
  const required = res.data?.required;
  // A strict server keeps history behind password setup. Only its own setup screen is
  // mounted for that explicit response. Re-check consent after setup changes the account.
  const setupFirst = user?.password_setup_required && res.error?.status === 403
    && ['password_setup_required', 'date_of_birth_required'].includes(res.error.code);
  const open = !check || setupFirst || (validConsentList(required) && required.length === 0 && !res.loading && !res.error);
  // The gate replaces the page, so the page will not report itself ready: the opening animation must not wait for it.
  useEffect(() => {
    if (!open && !res.loading) introReady();
  }, [open, res.loading]);
  if (open) return <>{children}</>;
  if (res.loading) return (
    <section className="stack">
      <Loading rows={2} />
      <div className="row">
        <Link className="btn ghost" to="/help">{t('help.title')}</Link>
        <button className="btn ghost" onClick={res.reload}>{t('common.retry')}</button>
      </div>
    </section>
  );
  if (res.error || !validConsentList(required)) return (
    <section className="stack">
      <ErrorState error={res.error ?? new ApiError(503, 'unavailable')} onRetry={res.reload} />
      <div className="row">
        <Link className="btn ghost" to="/help">{t('help.title')}</Link>
        <button className="btn ghost" onClick={() => void logout()}>{t('account.logout')}</button>
      </div>
    </section>
  );

  const accept = async () => {
    setTouched(true);
    if (!agree) return;
    setBusy(true);
    setErr(undefined);
    try {
      await acceptLegal(required.map((r) => r.document));
      res.reload();
    } catch (error) {
      setErr(error instanceof ApiError ? error.message : t('common.actionFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="glass pad stack" style={{ maxWidth: 560, margin: '0 auto' }} aria-labelledby="consent-h">
      <h1 id="consent-h">{t('legal.gate.title')}</h1>
      <p className="muted">{t('legal.gate.body')}</p>
      <ConsentCheck checked={agree} onChange={setAgree} error={touched && !agree ? t('legal.agreeRequired') : err} />
      <div className="row">
        <button className="btn" disabled={busy} onClick={() => void accept()}>{busy && <span className="spinner" aria-hidden="true" />}{t('legal.gate.accept')}</button>
        <Link className="btn ghost" to="/help">{t('help.title')}</Link>
        <button className="btn ghost" onClick={() => void logout()}>{t('account.logout')}</button>
      </div>
    </section>
  );
}
