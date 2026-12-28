import { getLocale, getLang, t } from '../i18n';

/** Money is integer tiyin (100 tiyin = 1 so'm); never floats. */
export function formatMoney(minor: number, currency: string): string {
  const whole = Math.trunc(minor / 100);
  const frac = Math.abs(minor % 100);
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const sep = getLang() === 'ru' ? ',' : '.';
  const amount = frac ? `${grouped}${sep}${String(frac).padStart(2, '0')}` : grouped;
  return `${amount} ${currency === 'UZS' ? t('currency.UZS') : currency}`;
}

/** Parse a user-typed amount in whole so'm into tiyin without floating point. */
export function toMinor(input: string): number | null {
  const clean = input.replace(/\s/g, '').replace(',', '.');
  const m = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(clean);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || 0);
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();
/** Date formatter for the current UI language; times are always shown in Tashkent time. */
function dtf(locale: string, month: 'short' | 'numeric'): Intl.DateTimeFormat {
  const id = `${locale}|${month}`;
  let f = dtfCache.get(id);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { day: 'numeric', month, year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Tashkent' });
    dtfCache.set(id, f);
  }
  return f;
}
/** Browsers ship little Uzbek CLDR data (Chromium prints "2026 M10 23"), so Uzbek dates are assembled here.
 *  The month names are the same in the 1995 and 2026 alphabets. */
const UZ_MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
export function formatInstant(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const locale = getLocale();
  if (!locale.startsWith('uz')) return dtf(locale, 'short').format(d);
  const p = Object.fromEntries(dtf('en-GB', 'numeric').formatToParts(d).map((x) => [x.type, x.value]));
  return `${Number(p.day)}-${UZ_MONTHS[Number(p.month) - 1]} ${p.year}, ${p.hour}:${p.minute}`;
}

/** Repeat the date only when the interval crosses midnight in Tashkent. */
export function formatInterval(start: string, end: string): string {
  const first = new Date(start);
  const last = new Date(end);
  if (!Number.isFinite(first.getTime()) || !Number.isFinite(last.getTime())) return '—';
  const parts = (date: Date) => Object.fromEntries(
    dtf('en-GB', 'numeric').formatToParts(date).map((p) => [p.type, p.value]),
  );
  const a = parts(first);
  const b = parts(last);
  const sameDay = a.year === b.year && a.month === b.month && a.day === b.day;
  return sameDay ? `${formatInstant(start)}–${b.hour}:${b.minute}` : `${formatInstant(start)} – ${formatInstant(end)}`;
}

export function shortId(id: string): string {
  return id.slice(0, 8);
}

export function initial(name: string): string {
  return (name.trim()[0] ?? '·').toUpperCase();
}

/** The login field starts as "+998": a full number typed or pasted after it gives "+998+998…"; drop the doubled prefix. */
export function dedupePhonePrefix(raw: string): string {
  const m = /^\+998\+?998(\d{9})$/.exec(raw.replace(/[\s()-]/g, ''));
  return m ? `+998${m[1]}` : raw.trim();
}

/** +998901234567 -> +998 90 123 45 67 (display only). */
export function prettyPhone(phone: string): string {
  const m = /^\+?998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phone.replace(/\s/g, ''));
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone;
}

/** Profile is opened frequently. Keep the complete account number in Settings. */
export function maskedPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return '•••';
  const prefix = /^998\d{9}$/.test(digits) ? `+998 ${digits.slice(3, 5)} ` : '';
  return `${prefix}••• •• ${digits.slice(-2)}`;
}
