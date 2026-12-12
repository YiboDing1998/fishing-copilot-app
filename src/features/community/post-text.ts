import i18n from '@/i18n';
import type { Post } from '@/services/api/posts';

/** "smallmouth bass" → "Smallmouth Bass"; names already capitalised stay as written. */
export const nice = (s: string | null | undefined) => (s && s === s.toLowerCase() ? s.replace(/\b[a-z]/g, (c) => c.toUpperCase()) : (s ?? ''));

/** A post's title: what was caught where ("空军" is what anglers call a day with no fish). */
export function postTitle(p: Pick<Post, 'count' | 'species' | 'water'>): string {
  return p.count
    ? i18n.t('posts.titleCatch', { species: nice(p.species), water: p.water || i18n.t('posts.theWater') })
    : i18n.t('posts.titleSkunk', { water: p.water || i18n.t('posts.theWater') });
}

/** The day's numbers saved with a post: air, water temperature, flow, level, wind. */
export function postNumbers(p: Post): [string, string][] {
  const w = p.conditions.weather ?? {};
  const r = p.conditions.river ?? {};
  const out: [string, string][] = [];
  if (w.high_f != null && w.low_f != null) out.push([i18n.t('conditions.air'), `${Math.round(w.low_f)}–${Math.round(w.high_f)}°F`]);
  if (r.water_temp) out.push([i18n.t('posts.waterTemp'), `${Math.round(r.water_temp.now)}°F`]);
  if (r.flow) out.push([i18n.t('posts.flow'), `${Number(r.flow.now).toLocaleString()} cfs`]);
  if (r.stage) out.push([i18n.t('posts.level'), `${r.stage.now} ft`]);
  if (w.max_wind_mph) out.push([i18n.t('conditions.wind'), `${Math.round(w.max_wind_mph)} mph`]);
  return out;
}

/** A colour of its own for a name or a fish, for letter avatars and photo-less cards. */
export function hue(s: string | null | undefined): number {
  let h = 0;
  for (const ch of s ?? '') h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

export function dayLabel(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString(i18n.language === 'zh' ? 'zh-CN' : 'en-US', { month: 'short', day: 'numeric' });
}
