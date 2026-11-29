import { getLocale } from '../i18n/index.js';

// Weight fields are text inputs so the app (not the browser) decides the decimal separator.
export const formatInput = (value, digits = 2) =>
  value === '' || value == null ? '' : new Intl.NumberFormat(getLocale(), { useGrouping: false, maximumFractionDigits: digits }).format(Number(value));

export function parseDecimal(text) {
  const s = String(text ?? '').trim().replace(/\s/g, '');
  if (!/^-?[\d.,]+$/.test(s)) return NaN;
  const lastSep = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  if (lastSep < 0) return Number(s);
  const whole = s.slice(0, lastSep).replace(/[.,]/g, ''), frac = s.slice(lastSep + 1);
  return Number(`${whole}.${frac}`);
}
