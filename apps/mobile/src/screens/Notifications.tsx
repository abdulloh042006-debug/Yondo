import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { api, errorText, type Schemas } from '../api';
import { EmptyList, PAGE_SIZE, PageControls } from '../listUi';
import { useNav } from '../nav';
import { formatInstant, hasKey, t } from '../shared';
import { FONT, useTheme } from '../theme';
import { AppBar, Button, Card, ErrorText, Loading, Row, Screen, Tag } from '../ui';
import { useResource } from '../useResource';
import { useUnread } from '../useUnreadNotifications';

type Notice = Schemas['NotificationRead'];

const kindLabel = (kind: string) => {
  const key = `notif.kind.${kind}`;
  return hasKey(key) ? t(key) : t('notif.generic');
};

export function NotificationsScreen() {
  const nav = useNav();
  const { palette } = useTheme();
  const { count, refresh } = useUnread();
  const offset = nav.route.name === 'notifications' ? nav.route.offset ?? 0 : 0;
  const res = useResource((signal) => api.get<Notice[]>('/notifications', {
    query: { limit: PAGE_SIZE + 1, offset }, signal,
  }), [offset]);
  const [error, setError] = useState<'notif.readError' | 'common.actionFailed'>();
  const [pending, setPending] = useState<string>();
  const writing = useRef(false);
  const unread = (count ?? 0) > 0 || !!res.data?.some(n => !n.read_at);
  useEffect(() => { void refresh(); }, [refresh]);

  const mark = async (notice?: Notice) => {
    if (writing.current || notice?.read_at) return;
    writing.current = true;
    setPending(notice?.id ?? 'all');
    setError(undefined);
    try {
      await api.post(notice ? `/notifications/${notice.id}/read` : '/notifications/read-all');
      res.reload();
      void refresh();
    } catch {
      setError(notice ? 'notif.readError' : 'common.actionFailed');
    } finally {
      writing.current = false;
      setPending(undefined);
    }
  };
  const open = (notice: Notice) => {
    if (!notice.booking_id) return;
    // A failed background read must never prevent opening the booking.
    if (!notice.read_at && !writing.current) {
      void api.post(`/notifications/${notice.id}/read`).then(refresh, () => {
        // The next visit fetches the inbox again, retaining the unread item.
      });
    }
    nav.push({ name: 'booking', id: notice.booking_id });
  };
  return (
    <Screen key={offset}>
      <AppBar title={t('nav.notifications')} onBack={nav.canGoBack ? nav.back : undefined} />
      {unread && (
        <Row>
          <Button kind="ghost" small label={t('notif.readAll')} busy={pending === 'all'} disabled={!!pending} onPress={() => void mark()} />
        </Row>
      )}
      {error && <ErrorText text={t(error)} />}
      {res.loading && !res.data ? (
        <Loading />
      ) : res.error ? (
        <>
          <ErrorText text={errorText(res.error)} />
          <Button kind="ghost" label={t('common.retry')} onPress={res.reload} />
        </>
      ) : !res.data?.length ? (
        <EmptyList icon="bell" title={t('notif.empty')} hint={offset ? undefined : t('notif.emptyBody')}
          action={offset ? undefined : { label: t('nav.bookings'), run: () => nav.switchTab('bookings') }} />
      ) : (
        <Card style={{ gap: 0, paddingVertical: 4 }}>
          {res.data.slice(0, PAGE_SIZE).map((n, i) => (
            <Row key={n.id} style={{ gap: 10, paddingVertical: 12, paddingHorizontal: 4, borderTopWidth: i ? 1 : 0, borderTopColor: palette.glassLine }}>
              <View style={{ flexGrow: 1, flexBasis: 146, gap: 4 }}>
                <Row>
                  <Text style={{ color: palette.fg, fontFamily: FONT.bold, fontSize: 16 }}>{kindLabel(n.kind)}</Text>
                  {!n.read_at && <Tag text={t('notif.new')} attention />}
                </Row>
                <Text style={{ color: palette.muted, fontFamily: FONT.body, fontSize: 14 }}>{formatInstant(n.created_at)}</Text>
              </View>
              {n.booking_id ? (
                <Button small kind="ghost" label={t('notif.open')} onPress={() => open(n)} />
              ) : !n.read_at && (
                <Button small kind="ghost" label={t('notif.read')} busy={pending === n.id}
                  disabled={!!pending || res.loading} onPress={() => void mark(n)} />
              )}
            </Row>
          ))}
        </Card>
      )}
      {res.data && <PageControls offset={offset} received={res.data.length} />}
    </Screen>
  );
}
