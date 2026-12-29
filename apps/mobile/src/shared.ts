/**
 * One source of truth with the web client: the uz/ru/en dictionaries (uz in the 2026 alphabet, 1995 derived),
 * formatting (money in integer tiyin, Tashkent time), error texts chosen by backend error `code`, labels and
 * the legal document versions are imported from apps/web/src, never copied. metro.config.js makes them
 * resolve React from this app.
 */
export {
  LANGS,
  UZ_ALPHABETS,
  applyLocaleTag,
  applySavedLang,
  getLang,
  getLocaleTag,
  getUzAlphabet,
  hasKey,
  onLocaleChange,
  setLang,
  setUzAlphabet,
  t,
  useLang,
  type Key,
  type Lang,
  type UzAlphabet,
} from '../../web/src/i18n';
export { toMinor, dedupePhonePrefix, formatInstant, formatMoney, initial, maskedPhone, prettyPhone } from '../../web/src/lib/format';
export { needsAccountSetup } from '../../web/src/lib/accountSetup';
export { messageFor } from '../../web/src/lib/messages';
export { normalizeUsername, passwordProblem, usernameValid } from '../../web/src/lib/credentials';
export { dobProblem } from '../../web/src/lib/age';
export { SERVICE_LABELS, BOOKING_STATUS, REPORT_CATEGORY, REPORT_STATUS, SUPPORT_STATUS, roleLabel, serviceLabel } from '../../web/src/lib/labels';
export { LEGAL_VERSIONS, validConsentList, type LegalDoc } from '../../web/src/legal/versions';
import type { components } from '../../web/src/api/schema';

export type Schemas = components['schemas'];
