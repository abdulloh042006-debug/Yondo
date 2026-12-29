import type { components } from '../api/schema';
import { t } from '../i18n';
import { formatMoney } from './format';

type Card = components['schemas']['CompanionCard'];

export function minPrice(card: Card): string | null {
  if (!card.services.length) return null;
  const s = card.services.reduce((a, b) => (b.price_minor < a.price_minor ? b : a));
  const price = t('card.priceFrom', { price: formatMoney(s.price_minor, s.currency) });
  return `${price} / ${t('common.minutesShort', { n: s.unit_minutes })}`;
}
