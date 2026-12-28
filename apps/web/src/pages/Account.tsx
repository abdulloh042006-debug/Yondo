import { useProfileDraft } from '../lib/profileDraft';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, type Schemas } from '../api/client';
import { useAuth, type User } from '../auth/AuthContext';
import { t } from '../i18n';
import { AppBar, GEAR } from '../ui/AppBar';
import { maskedPhone } from '../lib/format';
import { useToast } from '../ui/feedback';
import { Field } from '../ui/form';
import { useResource } from '../lib/useResource';
import { Reveal } from '../ui/motion';
import { MyPhotos } from '../ui/MyPhotos';

type CompanionProfile = Schemas['ProfileResponse'];

export function Account() {
  const { user } = useAuth();
  if (!user) return null;
  return <AccountView key={user.id} user={user} />;
}

function AccountView({ user }: { user: User }) {
  const { reload } = useAuth();
  const toast = useToast();
  const draft = useProfileDraft(user);
  const { editing, age, setAge, gender, setGender, city, setCity } = draft;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError>();
  // A customer may have no public name. Their private sign-in name stays in Settings.
  const companion = useResource(
    (signal) => (user.roles.includes('companion') ? api.get<CompanionProfile>('/companions/me/profile', { signal }) : Promise.resolve(null)),
    [user.id, user.roles.join(',')],
  );
  const pub = companion.data ?? null;
  const missing = <span className="tag">{t('profile.notSpecified')}</span>;

  const ageError = draft.ageInvalid ? t('account.ageRange') : err?.fields.age;

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (draft.ageInvalid || busy) return;
    setBusy(true);
    setErr(undefined);
    try {
      await api.put('/auth/profile', draft.payload);
      await reload();
      draft.close();
      toast.push('ok', t('account.saved'));
    } catch (error) {
      setErr(error instanceof ApiError ? error : new ApiError(0, 'network_error'));
    } finally {
      setBusy(false);
    }
  };

  /* Owner decision 2026-11-14: Profil holds only the person (photo, name, about, personal data + Tahrirlash);
     everything about the app and the account lives in Sozlamalar, which opens from here. */
  return (
    <div className="stack" style={{ gap: 20, maxWidth: 760, margin: '0 auto', width: '100%' }}>
      <AppBar
        title={t('account.title')}
        actions={
          <Link to="/settings" className="icon-btn" aria-label={t('settings.title')}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={GEAR} />
            </svg>
          </Link>
        }
      />
      <Reveal>
        <div className="glass pad stack">
          <div className="profile-head">
            <span className="avatar" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 9a8 8 0 0 1 16 0" />
              </svg>
            </span>
            <div className="stack" style={{ gap: 2 }}>
              <h2 style={{ margin: 0 }}>{pub?.display_name || maskedPhone(user.phone_number)}</h2>
            </div>
          </div>
          {pub?.bio && (
            <div className="stack" style={{ gap: 4 }}>
              <h3 style={{ margin: 0 }}>{t('common.description')}</h3>
              <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{pub.bio}</p>
            </div>
          )}
        </div>
      </Reveal>
      <Reveal delay={0.02}>
        <MyPhotos isCompanion={user.roles.includes('companion')} />
      </Reveal>
      <Reveal delay={0.03}>
        {editing ? (
          <form className="glass pad stack" onSubmit={save} noValidate>
            <h2>{t('account.personal')}</h2>
            <div className="bento">
              <Field
                label={t('account.age')}
                inputMode="numeric"
                value={age}
                readOnly={!!user.date_of_birth}
                hint={user.date_of_birth ? t('age.fromDob') : undefined}
                onChange={(e) => setAge(e.target.value)}
                error={ageError}
              />
              <Field label={t('account.gender')} value={gender} maxLength={64} onChange={(e) => setGender(e.target.value)} error={err?.fields.gender} />
              <Field label={t('common.city')} value={city} maxLength={128} onChange={(e) => setCity(e.target.value)} error={err?.fields.city} />
            </div>
            {err && !Object.keys(err.fields).length && <p className="err" role="alert">{err.message}</p>}
            <div className="row">
              <button className="btn" disabled={busy || draft.ageInvalid}>{busy && <span className="spinner" aria-hidden="true" />}{t('common.save')}</button>
              <button type="button" className="btn ghost" disabled={busy} onClick={draft.close}>{t('common.cancel')}</button>
            </div>
          </form>
        ) : (
          <section className="glass pad stack" aria-labelledby="pers-h">
            <h2 id="pers-h">{t('account.personal')}</h2>
            <dl className="kv">
              <dt>{t('account.age')}</dt><dd>{user.age ?? missing}</dd>
              <dt>{t('account.gender')}</dt><dd>{user.gender || missing}</dd>
              <dt>{t('common.city')}</dt><dd>{user.city || missing}</dd>
            </dl>
            <div><button className="btn" onClick={() => { setErr(undefined); draft.start(); }}>{t('common.edit')}</button></div>
          </section>
        )}
      </Reveal>
    </div>
  );
}
