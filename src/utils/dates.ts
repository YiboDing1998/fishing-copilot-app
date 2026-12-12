import { currentLocale } from '@/i18n';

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

/** Clock time of an ISO timestamp in the trip's zone (the server's waters are all Pacific or Central/Eastern; it sends offsets). */
export function clockTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(currentLocale(), { hour: 'numeric', minute: '2-digit' });
}
