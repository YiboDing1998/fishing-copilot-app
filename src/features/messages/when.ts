import i18n from '@/i18n';

/** "14:05" today, "Dec 3" this year, else the full date. Times from the server are in seconds. */
export function when(seconds: number): string {
  const d = new Date(seconds * 1000);
  const now = new Date();
  const locale = i18n.language === 'zh' ? 'zh-CN' : 'en-US';
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
  return d.toLocaleDateString(locale);
}
