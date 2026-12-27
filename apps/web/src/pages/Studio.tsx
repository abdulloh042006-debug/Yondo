import { motion } from 'motion/react';
import { Activity, useId, useRef, useState, type FormEvent, type Dispatch, type SetStateAction } from 'react';
import { api, ApiError, type Schemas } from '../api/client';
import { SafeImage } from '../ui/SafeImage';
import { t, type Key } from '../i18n';
import { formatInstant, formatMoney, toMinor } from '../lib/format';
import { APPLICATION_STATUS, BLOCKERS, CONTENT_STATUS, IDENTITY_STATUS, ACCOUNT_STATUS, SERVICE_LABELS, serviceLabel } from '../lib/labels';
import { useResource } from '../lib/useResource';
import { ConfirmDialog, Empty, ErrorState, Loading, StatusTag, useToast } from '../ui/feedback';
import { Field, Select, TextArea } from '../ui/form';
import { Reveal } from '../ui/motion';

type Application = Schemas['ApplicationResponse'];
type Profile = Schemas['ProfileResponse'];
type Status = Schemas['CompanionStatus'];
type Service = Schemas['ServiceResponse'];
type Availability = Schemas['AvailabilityResponse'];
type PhotoRow = Schemas['PhotoResponse'];
type ServiceDraft = { initial: Service | null; code: string; price: string; unit: number; desc: string; busy: boolean; err?: string; priceErr?: string };
type AvailabilityDraft = { from: string; to: string; busy: boolean; err?: string };
type Setter<T> = Dispatch<SetStateAction<T>>;
const emptyAvailability = (): AvailabilityDraft => ({ from: '', to: '', busy: false });

const TABS = [
  ['status', 'studio.tab.status'],
  ['application', 'studio.tab.application'],
  ['profile', 'studio.tab.profile'],
  ['services', 'studio.tab.services'],
  ['photos', 'studio.tab.photos'],
  ['availability', 'studio.tab.availability'],
] as const satisfies ReadonlyArray<readonly [string, Key]>;
type Tab = (typeof TABS)[number][0];

const msg = (e: unknown) => (e instanceof ApiError ? e.message : t('common.unexpected'));
const none = (e: ApiError | undefined) => e?.status === 404;

export function Studio() {
  const [tab, setTab] = useState<Tab>('status');
  // Drafts live for this Studio visit, not in browser storage. Only explicit saves write to the server.
  const [serviceDraft, setServiceDraft] = useState<ServiceDraft | null>(null);
  const [availabilityDraft, setAvailabilityDraft] = useState<AvailabilityDraft>(emptyAvailability);
  const [servicesRevision, setServicesRevision] = useState(0);
  const [availabilityRevision, setAvailabilityRevision] = useState(0);
  return (
    <div className="stack" style={{ gap: 18 }}>
      <h1>{t('account.studio')}</h1>
      <div className="glass-bar admin-nav" role="tablist" aria-label={t('studio.tabsAria')}>
        {TABS.map(([id, labelKey], index) => (
          <button
            key={id}
            id={`studio-tab-${id}`}
            role="tab"
            aria-controls="studio-panel"
            tabIndex={tab === id ? 0 : -1}
            onKeyDown={(event) => {
              const destinations: Record<string, number> = {
                ArrowLeft: (index + TABS.length - 1) % TABS.length,
                ArrowRight: (index + 1) % TABS.length,
                Home: 0,
                End: TABS.length - 1,
              };
              const next = destinations[event.key];
              if (typeof next !== 'number') return;
              event.preventDefault();
              const nextTab = TABS[next][0];
              setTab(nextTab);
              document.getElementById(`studio-tab-${nextTab}`)?.focus();
            }}
            aria-selected={tab === id}
            className="chip"
            style={{ border: 0, position: 'relative', background: 'transparent' }}
            onClick={() => setTab(id)}
          >
            {tab === id && <motion.span layoutId="studio-pill" className="nav-pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            {t(labelKey)}
          </button>
        ))}
      </div>
      <div id="studio-panel" role="tabpanel" aria-labelledby={`studio-tab-${tab}`}>
        {tab === 'status' && <StatusTab goto={setTab} />}
        {/* Retain draft fields and pending saves for this signed-in visit. Hidden
            editors pause their effects and re-read the revision on return. */}
        <Activity mode={tab === 'application' ? 'visible' : 'hidden'}><ApplicationTab /></Activity>
        <Activity mode={tab === 'profile' ? 'visible' : 'hidden'}><ProfileTab /></Activity>
        {tab === 'services' && <ServicesTab draft={serviceDraft} setDraft={setServiceDraft} revision={servicesRevision} onSaved={() => { setServiceDraft(null); setServicesRevision((n) => n + 1); }} />}
        {tab === 'photos' && <PhotosTab />}
        {tab === 'availability' && <AvailabilityTab draft={availabilityDraft} setDraft={setAvailabilityDraft} revision={availabilityRevision} onSaved={() => { setAvailabilityDraft(emptyAvailability()); setAvailabilityRevision((n) => n + 1); }} />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ status */
function StatusTab({ goto }: { goto: (t: Tab) => void }) {
  const res = useResource((signal) => api.get<Status>('/companions/me/status', { signal }), []);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (res.loading && !res.data) return <Loading rows={2} />;
  if (none(res.error))
    return (
      <Empty title={t('studio.status.createFirst')} action={<button className="btn" onClick={() => goto('application')}>{t('studio.status.createApp')}</button>}>
        {t('studio.status.appearsAfter')}
      </Empty>
    );
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />;
  const s = res.data!;
  const act = async (path: 'activate' | 'deactivate') => {
    setBusy(true);
    try {
      const out = await api.post<Status | undefined>(`/companions/me/${path}`);
      if (out) res.setData(out);
      else res.reload();
      toast.push('ok', path === 'activate' ? t('studio.status.activateOk') : t('studio.status.deactivateOk'));
      res.reload();
    } catch (e) {
      toast.push('bad', msg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Reveal>
      <div className="glass pad stack">
        <div className="spread">
          <h2>{t('studio.status.publicTitle')}</h2>
          <span className={`tag ${s.publicly_active ? 'ok' : 'warn'}`}>{s.publicly_active ? t('studio.status.visible') : t('studio.status.hidden')}</span>
        </div>
        <dl className="kv">
          <dt>{t('studio.tab.application')}</dt><dd><StatusTag map={APPLICATION_STATUS} value={s.application_status} /></dd>
          <dt>{t('studio.status.content')}</dt><dd><StatusTag map={CONTENT_STATUS} value={s.content_status} /></dd>
          <dt>{t('settings.account')}</dt><dd><StatusTag map={ACCOUNT_STATUS} value={s.account_status} /></dd>
          <dt>{t('studio.status.identity')}</dt><dd>{IDENTITY_STATUS[s.identity_status] ?? s.identity_status}</dd>
        </dl>
        <p className="hint">{t('studio.status.note')}</p>
        {s.blockers.length > 0 && (
          <div className="banner">
            <b>{t('studio.status.blockers')}</b>
            <ul>{s.blockers.map((b) => <li key={b}>{BLOCKERS[b] ?? b}</li>)}</ul>
          </div>
        )}
        <div className="row">
          {!s.activation_requested ? (
            <button className="btn" disabled={busy || s.content_status !== 'approved'} onClick={() => void act('activate')}>{t('studio.status.requestActivation')}</button>
          ) : (
            <button className="btn ghost" disabled={busy} onClick={() => void act('deactivate')}>{t('studio.status.unlist')}</button>
          )}
          {s.content_status !== 'approved' && <span className="hint">{t('studio.status.needApproved')}</span>}
        </div>
      </div>
    </Reveal>
  );
}

/* ------------------------------------------------------------- application */
function ApplicationTab() {
  const res = useResource((signal) => api.get<Application>('/companions/me/application', { signal }), []);
  if (res.loading && res.data === undefined && !res.error) return <Loading rows={2} />;
  if (res.error && !none(res.error)) return <ErrorState error={res.error} onRetry={res.reload} />;
  // Remount whenever the server-side revision/status changes so the editor shows saved text.
  return <ApplicationForm key={`${res.data?.id}|${res.data?.revision}|${res.data?.status}`} app={res.data} onSaved={res.setData} />;
}

function ApplicationForm({ app, onSaved }: { app: Application | undefined; onSaved: (a: Application) => void }) {
  const toast = useToast();
  const [text, setText] = useState(app?.statement ?? '');
  const [busy, setBusy] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const editable = !app || ['draft', 'rejected', 'withdrawn'].includes(app.status);
  const saveFirst = app?.status === 'draft' && text !== app.statement;
  const saveHintId = useId();

  const run = async (fn: () => Promise<Application>, ok: string) => {
    setBusy(true);
    try {
      onSaved(await fn());
      toast.push('ok', ok);
    } catch (e) {
      toast.push('bad', msg(e));
    } finally {
      setBusy(false);
    }
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!editable || busy) return;
    void run(() => (app ? api.put<Application>('/companions/me/application', { statement: text }) : api.post<Application>('/companions/me/application', { statement: text })), t('studio.app.saved'));
  };

  return (
    <Reveal>
      <div className="glass pad stack">
        <div className="spread">
          <h2>{t('studio.app.title')}</h2>
          {app && <StatusTag map={APPLICATION_STATUS} value={app.status} />}
        </div>
        {app?.status === 'rejected' && app.review_note && (
          <div className="banner bad"><b>{t('studio.app.rejectReason')}</b> {app.review_note}</div>
        )}
        {app?.status === 'submitted' && <p className="banner">{t('studio.app.submittedBanner')}</p>}
        {app?.status === 'approved' && <p className="banner">{t('studio.app.approvedBanner')}</p>}
        <form className="stack" onSubmit={save}>
          <TextArea label={t('studio.app.statement')} value={text} onChange={(e) => setText(e.target.value)} disabled={!editable} readOnly={busy} hint={t('studio.app.statementHint')} />
          {saveFirst && <p id={saveHintId} className="hint" role="status">{t('studio.review.saveFirst')}</p>}
          <div className="row">
            {editable && <button className="btn ghost" disabled={busy}>{t('common.save')}</button>}
            {app?.status === 'draft' && (
              <button
                type="button" className="btn" disabled={busy || saveFirst}
                aria-describedby={saveFirst ? saveHintId : undefined}
                onClick={() => {
                  if (!busy && !saveFirst) void run(() => api.post<Application>('/companions/me/application/submit'), t('studio.app.submitted'));
                }}
              >{t('studio.app.submit')}</button>
            )}
            {app && app.status !== 'withdrawn' && (
              <button type="button" className="btn ghost" disabled={busy} onClick={() => setConfirmWithdraw(true)}>{t('studio.app.withdraw')}</button>
            )}
          </div>
        </form>
        <ConfirmDialog
          open={confirmWithdraw}
          danger
          title={t('studio.app.withdrawTitle')}
          body={t('studio.app.withdrawBody')}
          confirmLabel={t('studio.app.withdrawConfirm')}
          onClose={() => setConfirmWithdraw(false)}
          onConfirm={async () => {
            onSaved(await api.post<Application>('/companions/me/application/withdraw'));
            toast.push('ok', t('studio.app.withdrawn'));
            setConfirmWithdraw(false);
          }}
        />
      </div>
    </Reveal>
  );
}

/* ----------------------------------------------------------------- profile */
const split = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

function ProfileTab() {
  const res = useResource((signal) => api.get<Profile>('/companions/me/profile', { signal }), []);
  if (res.loading && res.data === undefined && !res.error) return <Loading rows={2} />;
  if (res.error && !none(res.error)) return <ErrorState error={res.error} onRetry={res.reload} />;
  return <ProfileForm key={`${res.data?.id}|${res.data?.revision}|${res.data?.content_status}`} p={res.data} onSaved={res.setData} />;
}

function ProfileForm({ p, onSaved }: { p: Profile | undefined; onSaved: (p: Profile) => void }) {
  const toast = useToast();
  const [name, setName] = useState(p?.display_name ?? '');
  const [bio, setBio] = useState(p?.bio ?? '');
  const [langs, setLangs] = useState(p?.languages.join(', ') ?? '');
  const [interests, setInterests] = useState(p?.interests.join(', ') ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ApiError>();
  const editable = !p || ['draft', 'rejected', 'approved'].includes(p.content_status);
  const canSubmit = !!p && ['draft', 'rejected'].includes(p.content_status);
  const saveFirst = !!p && canSubmit && (
    name !== p.display_name || bio !== p.bio || langs !== p.languages.join(', ') || interests !== p.interests.join(', ')
  );
  const saveHintId = useId();

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!editable || busy) return;
    if (!name.trim()) {
      setErr(new ApiError(422, 'validation_error', undefined, { display_name: t('studio.profile.nameRequired') }));
      return;
    }
    setBusy(true);
    setErr(undefined);
    const body = { display_name: name.trim(), bio, languages: split(langs), interests: split(interests) };
    try {
      onSaved(p ? await api.put<Profile>('/companions/me/profile', body) : await api.post<Profile>('/companions/me/profile', body));
      toast.push('ok', t('account.saved'));
    } catch (error) {
      setErr(error instanceof ApiError ? error : new ApiError(0, 'network_error'));
    } finally {
      setBusy(false);
    }
  };
  const submit = async () => {
    if (!canSubmit || busy || saveFirst) return;
    setBusy(true);
    try {
      onSaved(await api.post<Profile>('/companions/me/profile/submit'));
      toast.push('ok', t('studio.profile.submitted'));
    } catch (error) {
      toast.push('bad', msg(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Reveal>
      <form className="glass pad stack" onSubmit={save} noValidate>
        <div className="spread">
          <h2>{t('studio.profile.title')}</h2>
          {p && <StatusTag map={CONTENT_STATUS} value={p.content_status} />}
        </div>
        {p?.content_status === 'rejected' && p.review_note && <div className="banner bad"><b>{t('studio.app.rejectReason')}</b> {p.review_note}</div>}
        {p?.content_status === 'pending' && <p className="banner">{t('studio.profile.pendingBanner')}</p>}
        {!p && <p className="hint">{t('studio.profile.createFirst')}</p>}
        <Field label={t('studio.profile.displayName')} readOnly={!editable || busy} value={name} maxLength={128} onChange={(e) => setName(e.target.value)} error={err?.fields.display_name} />
        <TextArea label={t('common.description')} readOnly={!editable || busy} value={bio} maxLength={8000} onChange={(e) => setBio(e.target.value)} hint={t('studio.profile.bioHint')} />
        <Field label={t('profile.languages')} readOnly={!editable || busy} value={langs} onChange={(e) => setLangs(e.target.value)} hint={t('studio.profile.languagesHint')} />
        <Field label={t('profile.interests')} readOnly={!editable || busy} value={interests} onChange={(e) => setInterests(e.target.value)} hint={t('studio.profile.interestsHint')} />
        {err && !Object.keys(err.fields).length && <p className="err" role="alert">{err.message}</p>}
        {editable && <p className="hint">{t('studio.profile.editWarning')}</p>}
        {saveFirst && <p id={saveHintId} className="hint" role="status">{t('studio.review.saveFirst')}</p>}
        <div className="row">
          {editable && <button className="btn ghost" disabled={busy}>{t('common.save')}</button>}
          {canSubmit && (
            <button type="button" className="btn" disabled={busy || saveFirst} aria-describedby={saveFirst ? saveHintId : undefined} onClick={() => void submit()}>{t('studio.app.submit')}</button>
          )}
        </div>
      </form>
    </Reveal>
  );
}

/* ---------------------------------------------------------------- services */
function ServicesTab({ draft, setDraft, revision, onSaved }: { draft: ServiceDraft | null; setDraft: Setter<ServiceDraft | null>; revision: number; onSaved: () => void }) {
  const res = useResource((signal) => api.get<Service[]>('/companions/me/services', { signal }), [revision]);
  const toast = useToast();
  const [removing, setRemoving] = useState<Service | null>(null);
  if (res.loading && !res.data) return <Loading rows={2} />;
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />;
  const list = res.data ?? [];
  const taken = list.map((s) => s.service_code);
  const locked = !!draft?.busy;
  const open = (initial: Service | null) => {
    if (locked) return;
    setDraft({
      initial, code: initial?.service_code ?? Object.keys(SERVICE_LABELS).find((c) => !taken.includes(c)) ?? 'coffee',
      price: initial ? String(initial.price_minor / 100) : '', unit: initial?.unit_minutes ?? 60,
      desc: initial?.description ?? '', busy: false,
    });
  };
  return (
    <Reveal>
      <div className="stack">
        <div className="spread">
          <h2>{t('profile.services')}</h2>
          <button className="btn sm" disabled={locked} onClick={() => open(null)}>{t('studio.svc.add')}</button>
        </div>
        {list.length === 0 && !draft && <Empty title={t('studio.svc.none')}>{t('studio.svc.noneBody')}</Empty>}
        {list.map((s) => (
          <div key={s.id} className="glass pad tight spread">
            <div>
              <h3>{serviceLabel(s.service_code)}</h3>
              <p className="muted">{formatMoney(s.price_minor, s.currency)} / {t('book.minutesLong', { n: s.unit_minutes })}</p>
              {s.description && <p className="hint">{s.description}</p>}
            </div>
            <div className="row">
              <button className="btn sm ghost" disabled={locked} onClick={() => open(s)}>{t('common.edit')}</button>
              <button className="btn sm ghost" disabled={locked} onClick={() => setRemoving(s)}>{t('common.delete')}</button>
            </div>
          </div>
        ))}
        {draft && (
          <ServiceForm
            draft={draft}
            setDraft={setDraft}
            taken={taken}
            onDone={onSaved}
            onCancel={() => setDraft(null)}
          />
        )}
        <ConfirmDialog
          open={!!removing}
          danger
          title={t('studio.svc.removeTitle')}
          body={removing ? t('studio.svc.removeBody', { name: serviceLabel(removing.service_code) }) : ''}
          confirmLabel={t('common.delete')}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await api.del(`/companions/me/services/${removing!.id}`);
            toast.push('ok', t('studio.svc.removed'));
            setRemoving(null);
            res.reload();
          }}
        />
      </div>
    </Reveal>
  );
}

function ServiceForm({ draft, setDraft, taken, onDone, onCancel }: { draft: ServiceDraft; setDraft: Setter<ServiceDraft | null>; taken: string[]; onDone: () => void; onCancel: () => void }) {
  const toast = useToast();
  const { initial, code, price, unit, desc, busy, err, priceErr } = draft;
  const update = (change: Partial<ServiceDraft>) => setDraft((current) => current ? { ...current, ...change } : current);
  const edit = (change: Partial<ServiceDraft>) => {
    if (!busy) update(change);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const minor = toMinor(price);
    if (minor === null || minor <= 0) return update({ priceErr: t('studio.svc.priceErr') });
    update({ priceErr: undefined, busy: true, err: undefined });
    const body = { service_code: code, price_minor: minor, currency: 'UZS', unit_minutes: unit, description: desc.trim() };
    try {
      if (initial) await api.put(`/companions/me/services/${initial.id}`, body);
      else await api.post('/companions/me/services', body);
      toast.push('ok', t('studio.svc.saved'));
      onDone();
    } catch (error) {
      update({ err: msg(error), busy: false });
    }
  };
  return (
    <form className="glass pad stack" onSubmit={submit} aria-busy={busy} noValidate>
      <h3>{initial ? t('studio.svc.editTitle') : t('studio.svc.newTitle')}</h3>
      <Select label={t('discovery.serviceType')} value={code} disabled={!!initial || busy} onChange={(e) => edit({ code: e.target.value })}>
        {Object.entries(SERVICE_LABELS).map(([c, l]) => <option key={c} value={c} disabled={!initial && taken.includes(c)}>{l}</option>)}
      </Select>
      <div className="bento">
        <Field label={t('studio.svc.price')} inputMode="numeric" value={price} disabled={busy} onChange={(e) => edit({ price: e.target.value })} error={priceErr} />
        <Select label={t('studio.svc.unit')} value={unit} disabled={busy} onChange={(e) => edit({ unit: Number(e.target.value) })}>
          {[30, 60, 90, 120].map((n) => <option key={n} value={n}>{t('book.minutesLong', { n })}</option>)}
        </Select>
      </div>
      <TextArea label={t('common.description')} value={desc} maxLength={2000} disabled={busy} onChange={(e) => edit({ desc: e.target.value })} />
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button className="btn" disabled={busy}>{busy ? t('common.loading') : t('common.save')}</button><button type="button" className="btn ghost" disabled={busy} onClick={onCancel}>{t('common.cancel')}</button></div>
    </form>
  );
}

/* ------------------------------------------------------------------ photos */
function PhotosTab() {
  const res = useResource((signal) => api.get<PhotoRow[]>('/companions/me/photos', { signal }), []);
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<PhotoRow | null>(null);
  if (res.loading && !res.data) return <Loading rows={2} />;
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />;
  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return toast.push('bad', t('studio.photo.typeErr'));
    setBusy(true);
    try {
      await api.upload('/companions/me/photos', file);
      toast.push('ok', t('studio.photo.uploaded'));
      res.reload();
    } catch (e) {
      toast.push('bad', msg(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <Reveal>
      <div className="stack">
        <div className="spread">
          <h2>{t('studio.tab.photos')}</h2>
          <button className="btn sm" disabled={busy} onClick={() => input.current?.click()}>{busy && <span className="spinner" aria-hidden="true" />}{t('studio.photo.upload')}</button>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label={t('studio.photo.choose')} onChange={(e) => void upload(e.target.files?.[0])} />
        </div>
        <p className="hint">{t('studio.photo.reviewNote')}</p>
        {(res.data ?? []).length === 0 ? <Empty title={t('studio.photo.none')}>{t('studio.photo.noneBody')}</Empty> : (
          <div className="gallery">
            {res.data!.map((p) => (
              <div key={p.id} className="glass tight stack" style={{ padding: 10 }}>
                <OwnPhoto id={p.id} />
                <div className="spread"><span className="hint">№ {p.position + 1}</span><button className="btn sm ghost" onClick={() => setRemoving(p)}>{t('common.delete')}</button></div>
              </div>
            ))}
          </div>
        )}
        <ConfirmDialog
          open={!!removing}
          danger
          title={t('studio.photo.removeTitle')}
          body={t('studio.photo.removeBody')}
          confirmLabel={t('common.delete')}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await api.del(`/companions/me/photos/${removing!.id}`);
            toast.push('ok', t('studio.photo.removed'));
            setRemoving(null);
            res.reload();
          }}
        />
      </div>
    </Reveal>
  );
}

function OwnPhoto({ id }: { id: string }) {
  const res = useResource((signal) => api.get<Schemas['PhotoDownload']>(`/companions/me/photos/${id}/download`, { signal }), [id]);
  return (
    <div className="media" style={{ borderRadius: 'var(--r-sm)', aspectRatio: '3 / 4' }}>
      <SafeImage src={res.data?.url ?? (res.error ? null : undefined)} alt={t('studio.photo.uploadedAlt')} loading="lazy" />
    </div>
  );
}

/* ------------------------------------------------------------ availability */
function AvailabilityTab({ draft, setDraft, revision, onSaved }: { draft: AvailabilityDraft; setDraft: Setter<AvailabilityDraft>; revision: number; onSaved: () => void }) {
  const res = useResource((signal) => api.get<Availability[]>('/companions/me/availability', { signal }), [revision]);
  const toast = useToast();
  const { from, to, busy, err } = draft;
  const update = (change: Partial<AvailabilityDraft>) => setDraft((current) => ({ ...current, ...change }));
  if (res.loading && !res.data) return <Loading rows={2} />;
  if (res.error) return <ErrorState error={res.error} onRetry={res.reload} />;
  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const a = from ? new Date(`${from}:00+05:00`) : null;
    const b = to ? new Date(`${to}:00+05:00`) : null;
    if (!a || !b || Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return update({ err: t('studio.av.pickErr') });
    if (b <= a) return update({ err: t('studio.av.orderErr') });
    update({ busy: true, err: undefined });
    try {
      await api.post('/companions/me/availability', { starts_at: a.toISOString(), ends_at: b.toISOString(), timezone: 'Asia/Tashkent' });
      toast.push('ok', t('studio.av.added'));
      onSaved();
    } catch (error) {
      update({ err: msg(error), busy: false });
    }
  };
  const remove = async (id: string) => {
    try {
      await api.del(`/companions/me/availability/${id}`);
      toast.push('ok', t('studio.av.removed'));
      res.reload();
    } catch (e) {
      toast.push('bad', msg(e));
    }
  };
  return (
    <Reveal>
      <div className="stack">
        <h2>{t('studio.av.title')}</h2>
        <form className="glass pad stack" onSubmit={add} aria-busy={busy} noValidate>
          <div className="bento">
            <Field label={t('studio.av.from')} type="datetime-local" value={from} disabled={busy} onChange={(e) => { if (!busy) update({ from: e.target.value }); }} />
            <Field label={t('studio.av.to')} type="datetime-local" value={to} disabled={busy} onChange={(e) => { if (!busy) update({ to: e.target.value }); }} />
          </div>
          {err && <p className="err" role="alert">{err}</p>}
          <div><button className="btn" disabled={busy}>{busy ? t('common.loading') : t('studio.av.add')}</button></div>
        </form>
        {(res.data ?? []).length === 0 ? <Empty title={t('studio.av.none')}>{t('studio.av.noneBody')}</Empty> : res.data!.map((a) => (
          <div key={a.id} className="glass pad tight spread">
            <span>{formatInstant(a.starts_at)} — {formatInstant(a.ends_at)}</span>
            <button className="btn sm ghost" disabled={busy} onClick={() => void remove(a.id)}>{t('common.delete')}</button>
          </div>
        ))}
      </div>
    </Reveal>
  );
}
