import { useCompanionPhoto } from '../../../web/src/lib/useCompanionPhoto';
import { useAuth } from '../auth';
import { Pressable, Text, View, type DimensionValue } from 'react-native';

import { api, type Schemas } from '../api';
import { useReducedMotion } from '../brand';
import { HeartButton } from '../favorites';
import { CardStats } from '../likes';
import { formatMoney, initial, t } from '../shared';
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
    : { width: w, aspectRatio: 4 / 5, borderRadius: 18, backgroundColor: palette.chip };
  if (photo) {
    return <SafeImage src={url} style={box} alt={photo.caption || t('card.photoAlt', { name: card.display_name })} />;
  }
  return (
    <View style={[box, { alignItems: 'center', justifyContent: 'center' }]} aria-hidden>
      <Text style={{ color: palette.fg, fontSize: (size ?? 180) / 2.6, fontFamily: FONT.display }}>{initial(card.display_name)}</Text>
    </View>
  );
}

/** Verified only when the API says `verified: true` (never inferred on the client). */
export function VerifiedTag({ card }: { card: Card }) {
  return card.verified === true ? <Tag text={t('card.verified')} attention /> : null;
}

export function priceFrom(card: Card): string {
  if (!card.services.length) return t('card.noPrices');
  const cheapest = card.services.reduce((a, b) => (b.price_minor < a.price_minor ? b : a));
  return t('card.priceFrom', { price: formatMoney(cheapest.price_minor, cheapest.currency) });
}

/** The web's companion card (photo, heart, verified tag, name, city/age, price) as one pressable glass card. */
export function CompanionRow({ card, onOpen }: { card: Card; onOpen: () => void }) {
  const { palette } = useTheme();
  const reduced = useReducedMotion();
  return (
    <View style={{ borderRadius: 22, borderWidth: 1, borderColor: palette.glassLine, backgroundColor: palette.glass, padding: 8 }}>
      <Pressable
        role="button"
        aria-label={t('card.open', { name: card.display_name })}
        onPress={onOpen}
        style={({ pressed }) => [{ gap: 10 }, pressed && { opacity: 0.9 }, pressed && !reduced && { transform: [{ scale: 0.985 }] }]}
      >
        <CompanionImage card={card} />
        <View style={{ paddingHorizontal: 8, paddingBottom: 8, gap: 4 }}>
          <Text style={{ color: palette.fg, fontSize: 20, fontFamily: FONT.display }}>
            {card.display_name}
            {card.age ? `, ${card.age}` : ''}
          </Text>
          {!!card.city && <Text style={{ color: palette.muted, fontFamily: FONT.body, fontSize: 15 }}>{card.city}</Text>}
          <CardStats card={card} />
          <Text style={{ color: palette.fg, fontFamily: FONT.medium, fontSize: 15 }}>{priceFrom(card)}</Text>
        </View>
      </Pressable>
      <View style={{ position: 'absolute', top: 16, right: 16 }}>
        <HeartButton id={card.id} name={card.display_name} />
      </View>
      {card.verified === true && (
        <View style={{ position: 'absolute', top: 16, left: 16 }}>
          <Tag text={t('card.verified')} attention />
        </View>
      )}
    </View>
  );
}
