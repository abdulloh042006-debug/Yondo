import { Pressable, Text } from 'react-native';

import { api, errorText, type Schemas } from '../api';
import { useAuth } from '../auth';
import { EmptyList, PAGE_SIZE, PageControls } from '../listUi';
import { useNav } from '../nav';
import { BOOKING_STATUS, formatInstant, formatMoney, serviceLabel, t } from '../shared';
import { FONT, useTheme } from '../theme';
import { Banner, Button, Card, ErrorText, H1, Loading, P, Row, Screen, Tag } from '../ui';
import { useResource } from '../useResource';

export type Booking = Schemas['BookingResponse'];
export const ATTENTION = new Set(['pending', 'cancelled', 'no-show', 'disputed']);

export function BookingsScreen() {
  const nav = useNav();
  const { user } = useAuth();
  const { palette } = useTheme();
  const offset = nav.route.name === 'bookings' ? nav.route.offset ?? 0 : 0;
  const res = useResource(
    (signal) => (user ? api.get<Booking[]>('/bookings', { signal, query: { limit: PAGE_SIZE + 1, offset } }) : Promise.resolve([] as Booking[])),
    [user?.id, offset],
  );
  if (!user) {
    return (
      <Screen>
        <H1>{t('bookings.title')}</H1>
        <P muted>{t('mobile.loginForBookings')}</P>
        <Button label={t('nav.login')} onPress={() => nav.push({ name: 'login' })} />
      </Screen>
    );
  }
  return (
    <Screen key={offset}>
      <H1>{t('bookings.title')}</H1>
      {(!!res.error || !!res.data?.length) && (
        <Row>
          <Button kind="ghost" small label={t(res.error ? 'common.retry' : 'safety.refresh')} busy={res.loading} onPress={res.reload} />
        </Row>
      )}
      {res.loading && !res.data && <Loading />}
      {!!res.error && <ErrorText text={errorText(res.error)} />}
      {res.data?.length === 0 && (
        <EmptyList icon="cal" title={t('bookings.empty')} hint={offset ? undefined : t('bookings.emptyBody')}
          action={offset ? undefined : { label: t('bookings.find'), run: () => nav.switchTab('discover') }} />
      )}
      {res.data?.slice(0, PAGE_SIZE).map((b) => (
        <Pressable
          key={b.id}
          role="button"
          aria-label={`${t('bd.open')}: ${serviceLabel(b.service_code)}, ${formatInstant(b.starts_at)}, ${BOOKING_STATUS[b.status]?.label ?? b.status}`}
          onPress={() => nav.push({ name: 'booking', id: b.id })}
        >
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ color: palette.fg, fontFamily: FONT.bold, fontSize: 16 }}>{serviceLabel(b.service_code)}</Text>
              <Tag text={BOOKING_STATUS[b.status]?.label ?? b.status} attention={ATTENTION.has(b.status)} />
            </Row>
            <P muted>{formatInstant(b.starts_at)}</P>
            <P>{b.meeting_place}</P>
            <P>{formatMoney(b.price_minor, b.currency)}</P>
          </Card>
        </Pressable>
      ))}
      {!!res.data?.length && <Banner text={t('bookings.banner')} />}
      {res.data && <PageControls offset={offset} received={res.data.length} />}
    </Screen>
  );
}
