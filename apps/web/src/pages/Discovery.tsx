import { AnimatePresence, motion } from 'motion/react';
import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { api, ApiError, type Schemas } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { t, type Key } from '../i18n';
import { toMinor } from '../lib/format';
import { SERVICE_LABELS } from '../lib/labels';
import { Dialog, Empty, ErrorState } from '../ui/feedback';
import { introReady } from '../ui/Intro';
import { useResource } from '../lib/useResource';
import { ServiceIcon } from '../ui/ServiceIcon';
import { Item } from '../ui/motion';
import { CardDeck } from './CardDeck';
import { CompanionCardView, useFavorites } from './companionParts';

type Page = Schemas['DiscoveryPage'];
export type Card = Schemas['CompanionCard'];
const PAGE = 12;
/** Filters shown as chips. `sort` and `view` are not filters: they never narrow the list. */
const FILTER_KEYS = ['q', 'city', 'service_code', 'language', 'rating_min', 'price_max'] as const;
type FilterKey = (typeof FILTER_KEYS)[number];
/** The sort orders the API offers (`/discovery/companions?sort=`); stars only come from reviews of completed meetings. */
export const SORTS = ['default', 'rating', 'meetings', 'likes'] as const;
const STARS = ['4.5', '4', '3'];

export function Discovery() {
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [draft, setDraft] = useState({ query, value: query });
  // Returning to the unfiltered home URL should also clear the displayed search.
  if (draft.query !== query) setDraft({ query, value: query });
  const draftQ = draft.value;
  const setDraftQ = (value: string) => setDraft({ query, value });
  const category = params.get('service_code') ?? '';
  const [sheet, setSheet] = useState(false);
  const { user } = useAuth();

  // Built from the live URL, not this render's `params`: React Router commits navigations in a transition, so a
  // fast second change (clear all, then a new sort) would otherwise start from a stale copy and bring filters back.
  const live = () => new URLSearchParams(window.location.search);
  const update = (changes: Record<string, string>) => {
    const next = live();
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next, { replace: true });
  };
  const active = FILTER_KEYS.filter((k) => params.get(k));
  const chips = active.filter((key) => key !== 'service_code' || !Object.hasOwn(SERVICE_LABELS, category));
  const sort = (SORTS as readonly string[]).includes(params.get('sort') ?? '') ? params.get('sort')! : 'default';
  const view = params.get('view') === 'cards' ? 'cards' : 'list';
  const candidate = location.state?.resumeCardId;
  const resumeId = user && view === 'cards' && typeof candidate === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(candidate) ? candidate : undefined;
  const clearAll = () => {
    const now = live();
    const next = new URLSearchParams();
    if (now.get('view')) next.set('view', now.get('view')!);
    if (now.get('sort')) next.set('sort', now.get('sort')!);
    setParams(next, { replace: true });
    setDraftQ('');
  };
  const chipLabel = (k: FilterKey): string => {
    const v = params.get(k)!;
    if (k === 'service_code' && v === 'romantic') return t('service.romantic');
    if (k === 'service_code' && Object.hasOwn(SERVICE_LABELS, v)) return SERVICE_LABELS[v];
    if (k === 'rating_min') return `${v}+ ★`;
    return v;
  };
  // Results remount when what is fetched changes (filters, sort, who is signed in), not when the view mode does.
  const fetchKey = new URLSearchParams(params);
  fetchKey.delete('view');

  return (
    <div className="discover">
      <section className="discover-head" aria-labelledby="discover-title">
        <div className="discover-intro">
          <h1 id="discover-title">{t('discovery.title')}</h1>
          <p>{t('discovery.subtitle')}</p>
        </div>
        <div className="discover-actions">
          <form
            className="discover-search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              update({ q: draftQ.trim() });
            }}
          >
            <label className="sr-only" htmlFor="q">{t('discovery.searchLabel')}</label>
            <input id="q" type="search" enterKeyHint="search" placeholder={t('discovery.placeholder')} value={draftQ} onChange={(e) => {
              setDraftQ(e.target.value);
              if (query && !e.target.value) update({ q: '' });
            }} maxLength={128} />
            <button type="submit" aria-label={t('discovery.search')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
              </svg>
            </button>
          </form>
          <button type="button" className="btn discover-filter" aria-haspopup="dialog" aria-expanded={sheet} onClick={() => setSheet(true)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M3 7h4m4 0h10M3 17h10m4 0h4" /><circle cx="9" cy="7" r="2" /><circle cx="15" cy="17" r="2" />
            </svg>
            <span>{active.length ? t('discovery.filtersCount', { n: active.length }) : t('discovery.filters')}</span>
            {!!active.length && <i aria-hidden="true">{active.length}</i>}
          </button>
        </div>
      </section>

      <section className="discover-filters" aria-label={t('discovery.filters')}>
        <Categories category={category} onSelect={(code) => update({ service_code: code })} />
        <AnimatePresence>
          {chips.length > 0 && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="row">
              {chips.map((k) => (
                <button key={k} type="button" className="chip" aria-label={t('discovery.chipRemove', { label: chipLabel(k) })} onClick={() => { update({ [k]: '' }); if (k === 'q') setDraftQ(''); }}>
                  {chipLabel(k)} <span aria-hidden="true">✕</span>
                </button>
              ))}
              <button type="button" className="chip" onClick={clearAll}>{t('discovery.clearAll')}</button>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      <Dialog open={sheet} title={t('discovery.filters')} onClose={() => setSheet(false)}>
        <FilterSheet
          params={params}
          onApply={(changes) => {
            update(changes);
            if ('q' in changes) setDraftQ(changes.q);
            setSheet(false);
          }}
          onClear={() => {
            clearAll();
            setSheet(false);
          }}
          onClose={() => setSheet(false)}
        />
      </Dialog>

      <div className="discover-toolbar">
        <label className="discover-sort">
          <span className="sr-only">{t('discovery.sort')}</span>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 20V4L3 8m4-4 4 4M17 4v16l-4-4m4 4 4-4" />
          </svg>
          <select value={sort} aria-label={t('discovery.sort')} onChange={(e) => update({ sort: e.target.value === 'default' ? '' : e.target.value })}>
            {SORTS.map((s) => <option key={s} value={s}>{t(`discovery.sort.${s}` as Key)}</option>)}
          </select>
        </label>
        <div className="seg" role="group" aria-label={t('discovery.view')}>
          {(['list', 'cards'] as const).map((v) => (
            <button key={v} type="button" className="chip" aria-pressed={view === v} onClick={() => update({ view: v === 'list' ? '' : v })}>
              <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={v === 'list' ? 'M4 5h4v5H4zM12 6h8m-8 4h6M4 14h4v5H4zm8 1h8m-8 4h6' : 'M5 8h14v13H5zM7 5h10M9 2h6'} />
              </svg>
              <span>{t(`discovery.view.${v}`)}</span>
            </button>
          ))}
        </div>
      </div>

      <Results key={`${fetchKey.toString()}|${user?.id ?? ''}`} params={params} view={view} resumeId={resumeId} signedIn={!!user} onClear={clearAll} hasFilters={active.length > 0} />
    </div>
  );
}

function Categories({ category, onSelect }: { category: string; onSelect: (code: string) => void }) {
  const [edges, setEdges] = useState({ start: true, end: false });
  const rail = useRef<HTMLDivElement>(null);
  const scroll = (distance: number) => {
    rail.current?.scrollBy?.({
      left: distance,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };
  useLayoutEffect(() => {
    const row = rail.current;
    const selected = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !selected || row.scrollWidth <= row.clientWidth) return;
    // Scroll the category rail only. Vertical page position belongs to the user.
    const left = selected.getBoundingClientRect().left - row.getBoundingClientRect().left;
    scroll(left - (row.clientWidth - selected.offsetWidth) / 2);
  }, [category]);
  useLayoutEffect(() => {
    const row = rail.current;
    if (!row) return;
    const measure = () => {
      const start = row.scrollLeft <= 1;
      const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
      setEdges((prev) => prev.start === start && prev.end === end ? prev : { start, end });
    };
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(row);
    for (const chip of row.children) observer?.observe(chip);
    row.addEventListener('scroll', measure, { passive: true });
    return () => { observer?.disconnect(); row.removeEventListener('scroll', measure); };
  }, []);
  const arrow = (prev: boolean) => (
    <button type="button" className="category-arrow" disabled={prev ? edges.start : edges.end}
      aria-label={t(prev ? 'discovery.prevServices' : 'discovery.nextServices')}
      onClick={() => scroll((rail.current?.clientWidth ?? 0) * (prev ? -.8 : .8))}>
      <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeLinecap="round" strokeWidth="2" strokeLinejoin="round" fill="none" aria-hidden="true">
        <path d={prev ? 'm15 6-6 6 6 6' : 'm9 6 6 6-6 6'} />
      </svg>
    </button>
  );
  return (
    <div className="category-rail">
      {arrow(true)}
      <div ref={rail} className="categories" role="group" aria-label={t('discovery.serviceType')}>
        {[['', t('discovery.all')], ...Object.entries(SERVICE_LABELS)].map(([code, label]) => (
          <motion.button type="button" key={code} className="chip" whileTap={{ scale: 0.95 }}
            aria-pressed={category === code}
            onClick={() => onSelect(code)}>
            <ServiceIcon code={code || 'all'} />{label}
          </motion.button>
        ))}
      </div>
      {arrow(false)}
    </div>
  );
}

/** The filter sheet edits a draft; nothing is fetched until "Natijalarni körsatiş". */
function FilterSheet({ params, onApply, onClear, onClose }: { params: URLSearchParams; onApply: (c: Record<string, string>) => void; onClear: () => void; onClose: () => void }) {
  const [stars, setStars] = useState(params.get('rating_min') ?? '');
  const [city, setCity] = useState(params.get('city') ?? '');
  const [language, setLanguage] = useState(params.get('language') ?? '');
  const [price, setPrice] = useState(params.get('price_max') ?? '');
  const [sort, setSort] = useState(params.get('sort') ?? 'default');
  const priceError = price.trim() && toMinor(price.trim()) === null ? t('discovery.numbersOnly') : undefined;
  const options = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const fields = options.current;
    const overlay = fields?.closest<HTMLElement>('.overlay');
    if (!viewport || !fields || !overlay) return;
    // Some keyboards resize or pan only the visual viewport. Leave pinch zoom alone.
    const fit = () => {
      const top = viewport.scale === 1 ? Math.max(0, viewport.offsetTop) : 0;
      const bottom = viewport.scale === 1 ? Math.max(0, window.innerHeight - viewport.height - top) : 0;
      overlay.style.setProperty('--filter-top', top + 'px');
      overlay.style.setProperty('--filter-bottom', bottom + 'px');
      const active = document.activeElement;
      if (!(active instanceof HTMLInputElement) || !fields.contains(active) || viewport.scale !== 1) return;
      const box = active.getBoundingClientRect();
      const frame = fields.getBoundingClientRect();
      if (box.bottom > frame.bottom - 5) fields.scrollTop += box.bottom - frame.bottom + 5;
      else if (box.top < frame.top + 5) fields.scrollTop += box.top - frame.top - 5;
    };
    fit();
    viewport.addEventListener('resize', fit);
    viewport.addEventListener('scroll', fit);
    return () => {
      viewport.removeEventListener('resize', fit);
      viewport.removeEventListener('scroll', fit);
    };
  }, []);
  return (
    <form
      className="discovery-sheet"
      onSubmit={(e) => {
        e.preventDefault();
        if (priceError) return;
        onApply({ rating_min: stars, city: city.trim(), language: language.trim(), price_max: price.trim(), sort: sort === 'default' ? '' : sort });
      }}
    >
      <div ref={options} className="stack discovery-options">
        <fieldset className="stack tight" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="label">{t('discovery.minStars')}</legend>
          <div className="row" style={{ gap: 6 }}>
            {['', ...STARS].map((v) => (
              <button key={v} type="button" className="chip" aria-pressed={stars === v} onClick={() => setStars(v)}>
                {v ? `${v}+ ★` : t('discovery.anyRating')}
              </button>
            ))}
          </div>
          <span className="hint">{t('discovery.starsNote')}</span>
        </fieldset>
        <fieldset className="stack tight" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="label">{t('discovery.sort')}</legend>
          <div className="row" style={{ gap: 6 }}>
            {SORTS.map((s) => (
              <button key={s} type="button" className="chip" aria-pressed={sort === s} onClick={() => setSort(s)}>
                {t(`discovery.sort.${s}` as Key)}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="discovery-fields">
          <div className="field">
            <label htmlFor="f-city">{t('common.city')}</label>
            <input id="f-city" className="input" value={city} onChange={(e) => setCity(e.target.value)} maxLength={128} placeholder="Toshkent" />
          </div>
          <div className="field">
            <label htmlFor="f-lang">{t('settings.language')}</label>
            <input id="f-lang" className="input" value={language} onChange={(e) => setLanguage(e.target.value)} maxLength={64} placeholder="uz" />
          </div>
          <div className="field">
            <label htmlFor="f-price">{t('discovery.maxPrice')}</label>
            <input id="f-price" className="input" inputMode="decimal" aria-invalid={!!priceError} aria-describedby={priceError ? 'f-price-err' : undefined} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="200 000" />
            {priceError && <span id="f-price-err" className="err" role="alert">{priceError}</span>}
          </div>
        </div>
      </div>
      <div className="discovery-actions">
        <button type="button" className="btn ghost" onClick={onClear}>{t('discovery.clearAll')}</button>
        <button type="button" className="btn ghost" onClick={onClose}>{t('discovery.close')}</button>
        <button type="submit" className="btn" disabled={!!priceError}>{t('discovery.apply')}</button>
      </div>
    </form>
  );
}

function Results({ params, view, resumeId, signedIn, hasFilters, onClear }: { params: URLSearchParams; resumeId?: string; view: 'list' | 'cards'; signedIn: boolean; hasFilters: boolean; onClear: () => void }) {
  const fav = useFavorites();
  const priceMax = params.get('price_max');
  const max = priceMax ? toMinor(priceMax) : null;
  const sort = params.get('sort');
  const base = {
    viewer_required: signedIn || undefined,
    q: params.get('q'),
    city: params.get('city'),
    service_code: params.get('service_code'),
    language: params.get('language'),
    rating_min: params.get('rating_min'),
    price_max_minor: max,
    sort: sort && (SORTS as readonly string[]).includes(sort) ? sort : null,
    limit: PAGE,
  };
  // Signed in: the token is sent so each card carries `liked_by_me`; discovery stays public otherwise.
  const first = useResource((signal) => api.get<Page>('/discovery/companions', { query: { ...base, offset: 0 }, anonymous: !signedIn, signal }), []);
  // The opening animation leaves when the first list has arrived or failed; pictures are not waited for.
  useLayoutEffect(() => {
    if (!first.loading) introReady();
  }, [first.loading]);
  const [extra, setExtra] = useState<Page['items']>([]);
  const [hasMore, setHasMore] = useState<boolean | null>(null);
  const [more, setMore] = useState(false);
  const [moreError, setMoreError] = useState<ApiError>();

  const items = [...(first.data?.items ?? []), ...extra];
  const canMore = hasMore ?? first.data?.has_more ?? false;
  const loadMore = async () => {
    if (more) return;
    setMore(true);
    setMoreError(undefined);
    try {
      const page = await api.get<Page>('/discovery/companions', { query: { ...base, offset: items.length }, anonymous: !signedIn });
      setExtra((e) => [...e, ...page.items]);
      setHasMore(page.has_more);
    } catch (e) {
      setMoreError(e instanceof ApiError ? e : new ApiError(0, 'network_error'));
    } finally {
      setMore(false);
    }
  };

  return (
    <section className="discover-results" aria-label={t('discovery.results')} aria-busy={first.loading || more}>
      <h2 className="sr-only">{t('discovery.results')}</h2>
      <div role="status" className="discover-count">
        {first.loading ? t('common.loading') : !first.error && t(canMore ? 'discovery.countMore' : 'discovery.count', { n: items.length })}
      </div>
      {first.loading && !first.data ? (
        <div className="grid-cards">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton" style={{ minHeight: 360 }} />)}
          <span className="sr-only">{t('common.loading')}…</span>
        </div>
      ) : first.error ? (
        <ErrorState error={first.error} onRetry={first.reload} />
      ) : items.length === 0 && !resumeId ? (
        <Empty
          icon="search"
          title={hasFilters ? t('discovery.noMatch') : t('discovery.noneVisible')}
          action={hasFilters ? <button className="btn" onClick={onClear}>{t('discovery.clearFilters')}</button> : undefined}
        >
          {hasFilters ? t('discovery.tryChange') : t('discovery.visibleAfter')}
        </Empty>
      ) : view === 'cards' ? (
        <CardDeck items={items} fav={fav} resumeId={resumeId} canResumeMore={canMore && hasMore === null} canMore={canMore} loadingMore={more} loadMore={loadMore} moreError={moreError} />
      ) : (
        <>
          <div className="grid-cards">
            {items.map((c, i) => (
              <Item key={c.id} index={i % PAGE}>
                <CompanionCardView card={c} fav={fav} />
              </Item>
            ))}
          </div>
          {moreError && <p className="err" role="alert" style={{ marginTop: 12 }}>{moreError.message}</p>}
          {canMore && (
            <div className="row" style={{ justifyContent: 'center', marginTop: 24 }}>
              <button className="btn ghost" disabled={more} onClick={() => void loadMore()}>
                {more && <span className="spinner" aria-hidden="true" />}{t('discovery.more')}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
