import i18n, { currentLocale } from '@/i18n';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD (what the server expects for a trip date). */
export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(d: Date, days: number): Date {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

/** "Sat, Dec 13" for a YYYY-MM-DD trip date (read at noon so no time zone moves it a day). */
export function dayLabel(iso: string, options?: Intl.DateTimeFormatOptions): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(currentLocale(), options ?? { weekday: 'short', month: 'short', day: 'numeric' });
}

/** Days between a unix time (seconds) and now: 0 today, 1 yesterday. */
export function daysAgo(unixSeconds: number, now = Date.now()): number {
  return Math.max(0, Math.floor((now / 1000 - unixSeconds) / 86400));
}

/** How long ago a day was, in a word: today, 3 days ago, 5 months ago, 2 years ago (the web app's reports.js ago). */
export function agoWords(day?: string, now = Date.now()): string {
  const then = Date.parse(day ?? '');
  if (Number.isNaN(then)) return '';
  const days = Math.max(0, Math.round((now - then) / 86_400_000));
  if (days < 31) return i18n.t(days ? 'common.daysAgo' : 'common.today', { count: days });
  return days < 365 ? i18n.t('common.monthsAgo', { count: Math.round(days / 30) }) : i18n.t('common.yearsAgo', { count: Math.round(days / 365) });
}
