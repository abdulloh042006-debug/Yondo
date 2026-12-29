import { Text, View } from 'react-native';
import { Icon, ICONS } from './brand';
import { useNav } from './nav';
import { t } from './shared';
import { FONT, useTheme } from './theme';
import { Button, P, Row } from './ui';

export const PAGE_SIZE = 50;

/** The API returns one extra row only to prove there is another page. */
export function PageControls({ offset, received }: { offset: number; received: number }) {
  const { setOffset } = useNav();
  const { palette } = useTheme();
  const more = received > PAGE_SIZE;
  if (!more && !offset) return null;
  const end = offset + Math.min(received, PAGE_SIZE);
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Button small kind="ghost" label={t('common.prev')} disabled={!offset}
        onPress={() => setOffset(Math.max(0, offset - PAGE_SIZE))} />
      <Text role="status" style={{ color: palette.muted, fontFamily: FONT.medium }}>
        {received ? (offset + 1) + '–' + end : '—'}
      </Text>
      <Button small kind="ghost" label={t('common.next')} disabled={!more}
        onPress={() => setOffset(offset + PAGE_SIZE)} />
    </Row>
  );
}

interface EmptyProps {
  icon: 'heart' | 'cal' | 'bell' | 'search';
  title: string;
  hint?: string;
  action?: { label: string; run: () => void };
}

export function EmptyList({ icon, title, hint, action }: EmptyProps) {
  const { palette } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48, gap: 14 }}>
      <View accessible={false} aria-hidden style={{ height: 112, width: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center',
        backgroundColor: palette.pill, borderColor: palette.accent, borderWidth: 1, borderStyle: 'dashed' }}>
        <Icon d={ICONS[icon]} size={44} color={palette.accent} />
      </View>
      <Text role="heading" aria-level={2} style={{ textAlign: 'center', color: palette.fg, fontFamily: FONT.display, fontSize: 21 }}>{title}</Text>
      {hint && <P muted style={{ textAlign: 'center', maxWidth: 340 }}>{hint}</P>}
      {action && <View style={{ minWidth: 200, maxWidth: '100%' }}><Button label={action.label} onPress={action.run} /></View>}
    </View>
  );
}
