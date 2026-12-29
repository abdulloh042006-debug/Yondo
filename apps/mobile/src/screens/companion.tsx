import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { SceneryPrint } from '../../../web/src/ui/Scenery';
import { minPrice } from '../../../web/src/lib/companionPrice';
import { useCompanionPhoto } from '../../../web/src/lib/useCompanionPhoto';
import { useAuth } from '../auth';
import { Pressable, Text, View, type DimensionValue } from 'react-native';

import { api, type Schemas } from '../api';
import { useReducedMotion } from '../brand';
import { HeartButton } from '../favorites';
import { serviceLabel, t } from '../shared';
import { SafeImage } from '../safeImage';
import { FONT, useTheme } from '../theme';
import { Tag } from '../ui';

export type Card = Schemas['CompanionCard'];
export function CompanionImage({ card, size }: { card: Card; size?: number }) {
  const { palette } = useTheme();
  const { user } = useAuth();
  const photo = card.photos[0];
  const url = useCompanionPhoto(api.get, card.id, photo?.id, user?.id);
  const w: DimensionValue = size ?? '100%';
  const box = size
    ? { width: w, height: size, borderRadius: 16, backgroundColor: palette.chip, borderColor: palette.glassLine, borderWidth: 1 }
    : { width: w, aspectRatio: 4 / 3, borderRadius: 18, backgroundColor: palette.chip };
  if (photo) {
    return <SafeImage src={url} style={box} alt={photo.caption || t('card.photoAlt', { name: card.display_name })} />;
  }
  return (
    <View style={[box, { overflow: 'hidden' }]} aria-hidden>
      <Svg width="100%" height="100%" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice">
        <SceneryPrint cafe={card.display_name.length % 2 === 1} ink={palette.fg}
          ground={palette.dark ? '#191816' : palette.bg} shade={palette.dark ? '#54271b' : '#fbd2c2'}
          G={G} Rect={Rect} Path={Path} Circle={Circle} Ellipse={Ellipse} />
      </Svg>
    </View>
  );
}

/** Verified only when the API says `verified: true` (never inferred on the client). */
export function VerifiedTag({ card }: { card: Card }) {
  return card.verified === true ? <Tag text={t('card.verified')} attention /> : null;
}

export function priceFrom(card: Card): string {
  return minPrice(card) ?? t('card.noPrices');
}

/** The web's companion card (photo, heart, verified tag, name, city/age, price) as one pressable glass card. */
export function CompanionRow({ card, onOpen }: { card: Card; onOpen: () => void }) {
  const { palette } = useTheme();
  const reduced = useReducedMotion();
  const rating = card.rating != null && card.review_count > 0
    ? '★ ' + card.rating.toFixed(1) + ' (' + card.review_count + ')'
    : t('card.noRating');
  const meta = [card.city, rating, t('card.meetings', { n: card.meeting_count }), t('like.count', { n: card.like_count })].filter(Boolean);
  const services = [...new Set(card.services.map(s => serviceLabel(s.service_code)))].slice(0, 4);
  return (
    <View style={{ borderRadius: 22, borderWidth: 1, borderColor: palette.glassLine, backgroundColor: palette.glass, padding: 8 }}>
      <Pressable
        role="button"
        aria-label={t('card.open', { name: card.display_name })}
        accessibilityHint={[priceFrom(card), ...meta, ...services].join('. ')}
        onPress={onOpen}
        style={({ pressed }) => [{ gap: 10 }, pressed && { opacity: 0.9 }, pressed && !reduced && { transform: [{ scale: 0.985 }] }]}
      >
        <CompanionImage card={card} />
        <View style={{ paddingHorizontal: 8, paddingBottom: 8, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
            <Text style={{ color: palette.fg, fontSize: 18, fontFamily: FONT.display, flexShrink: 1 }}>
              {card.display_name}{card.age ? ', ' + card.age : ''}
            </Text>
            <Text style={{ color: palette.fg, fontFamily: FONT.bold, fontSize: 14, flexShrink: 1 }}>{priceFrom(card)}</Text>
          </View>
          <Text style={{ color: palette.muted, fontFamily: FONT.body, fontSize: 14 }}>{meta.join(' · ')}</Text>
          {services.length > 0 && <Text style={{ color: palette.fg, fontFamily: FONT.medium }}>{services.join(' · ')}</Text>}
        </View>
      </Pressable>
      <View style={{ position: 'absolute', top: 16, right: 16 }}>
        <HeartButton id={card.id} name={card.display_name} />
      </View>
      {card.verified === true && (
        <View style={{ position: 'absolute', top: 16, left: 16 }}>
          <View style={{ backgroundColor: palette.surface, borderRadius: 99 }}><VerifiedTag card={card} /></View>
        </View>
      )}
    </View>
  );
}
