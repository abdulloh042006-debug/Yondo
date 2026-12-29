import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { servicePaths } from '../../../web/src/ui/servicePaths';
import { api, errorText, type Schemas } from '../api';
import { useAuth } from '../auth';
import { ICONS, Icon } from '../brand';
import { EmptyList } from '../listUi';
import { useNav } from '../nav';
import { formatMoney, SERVICE_LABELS, serviceLabel, t, toMinor, type Key } from '../shared';
import { FONT, useTheme } from '../theme';
import { Button, Chip, ChipGroup, ErrorText, Field, Loading, P, Row, Screen, Sheet, TOUCH } from '../ui';
import { useResource } from '../useResource';
import { CardDeck } from './CardDeck';
import { CompanionRow, type Card as CompanionCard } from './companion';

type Page = Schemas['DiscoveryPage'];
const SERVICES = ['all', ...Object.keys(SERVICE_LABELS)];
/** The API's sort orders (`/discovery/companions?sort=`). Stars only come from reviews of completed meetings. */
const SORTS = ['default', 'rating', 'meetings', 'likes'] as const;
type Sort = (typeof SORTS)[number];
const STARS = ['4.5', '4', '3'];
const LIMIT = 20;

interface Filters {
  service?: string;
  stars?: string;
  city?: string;
  language?: string;
  price?: string;
  sort: Sort;
}

export function DiscoverScreen() {
  const nav = useNav();
  const { user } = useAuth();
  const { palette } = useTheme();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>({ sort: 'default' });
  const [sheet, setSheet] = useState(false);
  const [view, setView] = useState<'list' | 'cards'>('list');
  const [extra, setExtra] = useState<CompanionCard[]>([]);
  const [more, setMore] = useState<{ busy: boolean; done: boolean; err?: string }>({ busy: false, done: false });
  const base = {
    viewer_required: user ? true : undefined,
    q: query,
    service_code: filters.service,
    rating_min: filters.stars,
    city: filters.city,
    language: filters.language,
    price_max_minor: filters.price ? toMinor(filters.price) : undefined,
    sort: filters.sort === 'default' ? undefined : filters.sort,
    limit: LIMIT,
  };
  // Signed in: the token is sent so each card carries `liked_by_me`; discovery stays public otherwise.
  const search = useRef<AbortSignal | null>(null);
  const first = useResource((signal) => {
    search.current = signal;
    setExtra([]);
    setMore({ busy: false, done: false });
    return api.get<Page>('/discovery/companions', { query: { ...base, offset: 0 }, signal, anonymous: !user });
  }, [query, filters, user?.id]);
  const items = first.data ? [...first.data.items, ...extra] : [];
  const hasMore = !!first.data?.has_more && !more.done;

  const loadMore = async () => {
    const signal = search.current;
    if (more.busy || !hasMore || !signal || signal.aborted) return;
    setMore({ busy: true, done: false });
    try {
      const page = await api.get<Page>('/discovery/companions', { query: { ...base, offset: items.length }, signal, anonymous: !user });
      if (signal.aborted) return;
      setExtra((x) => [...x, ...page.items]);
      setMore({ busy: false, done: !page.has_more });
    } catch (e) {
      if (signal.aborted) return;
      setMore({ busy: false, done: false, err: errorText(e) });
    }
  };

  const chips: { key: 'q' | 'city' | 'stars' | 'price' | 'language'; label: string }[] = [];
  if (query) chips.push({ key: 'q', label: query });
  if (filters.city) chips.push({ key: 'city', label: filters.city });
  if (filters.language) chips.push({ key: 'language', label: filters.language });
  const max = filters.price ? toMinor(filters.price) : null;
  if (max !== null) chips.push({ key: 'price', label: '≤ ' + formatMoney(max, 'UZS') });
  if (filters.stars) chips.push({ key: 'stars', label: `${filters.stars}+ ★` });
  const activeCount = chips.filter(c => c.key !== 'q').length + Number(!!filters.service);
  const submit = () => setQuery(q.trim());
  const clearAll = () => {
    setQ('');
    setQuery('');
    setFilters((f) => ({ sort: f.sort }));
  };
  const removeChip = (key: 'q' | 'city' | 'stars' | 'price' | 'language') => {
    if (key === 'q') {
      setQ('');
      setQuery('');
    } else setFilters((f) => ({ ...f, [key]: undefined }));
  };

  return (
    <Screen>
      <View style={{ gap: 8 }}>
        <View style={{ gap: 2 }}>
          <Text role="heading" aria-level={1} style={{ fontFamily: FONT.display, color: palette.fg, fontSize: 22 }}>{t('discovery.title')}</Text>
          <Text style={{ fontFamily: FONT.body, color: palette.muted, fontSize: 14 }}>{t('discovery.subtitle')}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: palette.line, backgroundColor: palette.surface, borderRadius: 28 }}>
            <Pressable role="button" aria-label={t('discovery.search')} onPress={submit}
              style={{ width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' }}>
              <Icon d={ICONS.search} size={20} color={palette.fg} />
            </Pressable>
            <TextInput aria-label={t('discovery.searchLabel')} placeholder={t('discovery.placeholder')} placeholderTextColor={palette.muted}
              value={q} onChangeText={value => { setQ(value); if (!value && query) setQuery(''); }}
              maxLength={128} returnKeyType="search" onSubmitEditing={submit} autoCorrect={false}
              style={{ flex: 1, minWidth: 0, minHeight: TOUCH, paddingRight: 14, fontFamily: FONT.body, fontSize: 16, color: palette.fg }} />
          </View>
          <Pressable role="button" aria-label={activeCount ? t('discovery.filtersCount', { n: activeCount }) : t('discovery.filters')}
            aria-expanded={sheet} onPress={() => setSheet(true)}
            style={{ width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.primary }}>
            <Icon d={ICONS.filter} size={22} color={palette.onPrimary} />
            {activeCount > 0 && <Text style={{ position: 'absolute', right: -4, top: -4, minWidth: 20, lineHeight: 20, borderRadius: 10,
              textAlign: 'center', color: palette.fg, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.accent,
              fontFamily: FONT.bold, fontSize: 12 }}>{activeCount}</Text>}
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
          {SERVICES.map(code => {
            const selected = (filters.service ?? 'all') === code;
            const color = selected ? palette.onPrimary : palette.fg;
            const label = code === 'all' ? t('discovery.all') : serviceLabel(code);
            return (
              <Pressable key={code} role="button" aria-label={label} aria-pressed={selected}
                onPress={() => setFilters(old => ({ ...old, service: code === 'all' || selected ? undefined : code }))}
                style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: TOUCH, borderRadius: 24, paddingHorizontal: 14,
                  backgroundColor: selected ? palette.primary : palette.glass, borderColor: selected ? palette.accent : palette.line, borderWidth: 1 },
                  pressed && { opacity: 0.82 }]}>
                <Icon d={servicePaths[code]} color={color} size={18} />
                <Text style={{ color, fontFamily: FONT.medium }}>{label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable role="button" aria-label={t('discovery.sort') + ', ' + t(('discovery.sort.' + filters.sort) as Key)}
            onPress={() => setSheet(true)} style={{ minHeight: TOUCH, flexShrink: 1, justifyContent: 'center', gap: 1 }}>
            <Text style={{ fontFamily: FONT.medium, color: palette.fg }}>{'↕  ' + t(('discovery.sort.' + filters.sort) as Key)}</Text>
            {first.data && <Text style={{ fontFamily: FONT.body, fontSize: 13, color: palette.muted }}>
              {t(hasMore ? 'discovery.countMore' : 'discovery.count', { n: items.length })}
            </Text>}
          </Pressable>
          <View role="radiogroup" aria-label={t('discovery.view')} style={{ flexDirection: 'row', borderRadius: 28, backgroundColor: palette.chip }}>
            {(['list', 'cards'] as const).map(option => (
              <Pressable key={option} role="radio" aria-label={t(('discovery.view.' + option) as Key)} aria-checked={view === option}
                onPress={() => setView(option)} style={{ width: 50, height: TOUCH, justifyContent: 'center', alignItems: 'center',
                  borderRadius: 24, backgroundColor: view === option ? palette.primary : 'transparent' }}>
                <Icon d={option === 'list' ? 'M4 5h16M4 12h16M4 19h16' : 'M7 6h13v15H7zM4 17H3V3h13'} size={18}
                  color={view === option ? palette.onPrimary : palette.fg} />
              </Pressable>
            ))}
          </View>
        </Row>
      </View>
      {chips.length > 0 && (
        <Row>
          {chips.map((c) => (
            <Pressable
              key={c.key}
              role="button"
              aria-label={t('discovery.chipRemove', { label: c.label })}
              onPress={() => removeChip(c.key)}
              style={({ pressed }) => [{ maxWidth: '100%', minHeight: TOUCH, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, justifyContent: 'center', backgroundColor: palette.glass, borderColor: palette.glassLine }, pressed && { opacity: 0.85 }]}
            >
              <Text style={{ color: palette.fg, fontFamily: FONT.medium }}>{`${c.label}  ✕`}</Text>
            </Pressable>
          ))}
          <Button kind="ghost" small label={t('discovery.clearAll')} onPress={clearAll} />
        </Row>
      )}

      {first.loading && <Loading />}
      {!!first.error && (
        <>
          <ErrorText text={errorText(first.error)} />
          <Button kind="ghost" label={t('common.retry')} onPress={first.reload} />
        </>
      )}
      {first.data && items.length === 0 && (
        <EmptyList icon="search" title={t(chips.length || filters.service ? 'discovery.noMatch' : 'discovery.noneVisible')}
          hint={chips.length || filters.service ? t('discovery.tryChange') : undefined}
          action={chips.length || filters.service ? { label: t('discovery.clearFilters'), run: clearAll } : undefined} />
      )}
      {first.data && items.length > 0 && view === 'cards' && (
        <CardDeck
          key={JSON.stringify([query, filters])}
          items={items}
          canMore={hasMore}
          loadingMore={more.busy}
          failed={!!more.err}
          loadMore={loadMore}
          onOpen={(id) => nav.push({ name: 'profile', id })}
          onSignIn={() => nav.push({ name: 'login', then: { name: 'discover' } })}
        />
      )}
      {view === 'list' && items.map((card) => <CompanionRow key={card.id} card={card} onOpen={() => nav.push({ name: 'profile', id: card.id })} />)}
      {more.err && <ErrorText text={more.err} />}
      {more.err && view === 'cards' && <Button kind="ghost" label={t('common.retry')} onPress={() => void loadMore()} />}
      {view === 'list' && hasMore && <Button kind="ghost" label={t('discovery.more')} busy={more.busy} onPress={() => void loadMore()} />}

      {sheet && <Sheet open title={t('discovery.filters')} onClose={() => setSheet(false)}>
        <FilterSheet
          value={filters}
          onApply={(f) => {
            setFilters(f);
            setSheet(false);
          }}
          onClear={() => {
            clearAll();
            setSheet(false);
          }}
          onClose={() => setSheet(false)}
        />
      </Sheet>}
    </Screen>
  );
}

/** Edits a draft; nothing is fetched until "Natijalarni körsatiş" (as on the web). */
function FilterSheet({ value, onApply, onClear, onClose }: { value: Filters; onApply: (f: Filters) => void; onClear: () => void; onClose: () => void }) {
  const [draft, setDraft] = useState<Filters>(value);
  const priceError = draft.price?.trim() && toMinor(draft.price) === null ? t('discovery.numbersOnly') : undefined;
  const { palette } = useTheme();
  const label = (text: string) => <Text style={{ color: palette.fg, fontFamily: FONT.bold, fontSize: 15 }}>{text}</Text>;
  return (
    <View style={{ gap: 12 }}>
      {label(t('discovery.minStars'))}
      <ChipGroup label={t('discovery.minStars')}>
        <Chip label={t('discovery.anyRating')} selected={!draft.stars} onPress={() => setDraft((d) => ({ ...d, stars: undefined }))} />
        {STARS.map((s) => (
          <Chip key={s} label={`${s}+ ★`} selected={draft.stars === s} onPress={() => setDraft((d) => ({ ...d, stars: s }))} />
        ))}
      </ChipGroup>
      <P muted>{t('discovery.starsNote')}</P>
      {label(t('discovery.sort'))}
      <ChipGroup label={t('discovery.sort')}>
        {SORTS.map((s) => (
          <Chip key={s} label={t(`discovery.sort.${s}` as Key)} selected={draft.sort === s} onPress={() => setDraft((d) => ({ ...d, sort: s }))} />
        ))}
      </ChipGroup>
      <Field label={t('common.city')} value={draft.city ?? ''} maxLength={128} onChangeText={city => setDraft(d => ({ ...d, city }))} />
      <Field label={t('settings.language')} value={draft.language ?? ''} maxLength={64} placeholder="uz, ru, en"
        onChangeText={language => setDraft(d => ({ ...d, language }))} />
      <Field label={t('discovery.maxPrice')} value={draft.price ?? ''} inputMode="decimal" error={priceError}
        onChangeText={price => setDraft(d => ({ ...d, price }))} />
      <Row>
        <Button label={t('discovery.apply')} disabled={!!priceError} onPress={() => onApply({ ...draft,
          city: draft.city?.trim(), language: draft.language?.trim(), price: draft.price?.trim() })} />
        <Button kind="ghost" label={t('discovery.close')} onPress={onClose} />
        <Button kind="ghost" label={t('discovery.clearAll')} onPress={onClear} />
      </Row>
    </View>
  );
}
