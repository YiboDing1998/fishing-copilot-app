import i18n from '@/i18n';
import type { Moment, Post } from '@/services/api/posts';

/** "smallmouth bass" → "Smallmouth Bass"; names already capitalised stay as written. */
export const nice = (s: string | null | undefined) => (s && s === s.toLowerCase() ? s.replace(/\b[a-z]/g, (c) => c.toUpperCase()) : (s ?? ''));

/** A post's title: what was caught where ("空军" is what anglers call a day with no fish). */
export function postTitle(p: Pick<Post, 'count' | 'species' | 'water'>): string {
  return p.count
    ? i18n.t('posts.titleCatch', { species: nice(p.species), water: p.water || i18n.t('posts.theWater') })
    : i18n.t('posts.titleSkunk', { water: p.water || i18n.t('posts.theDay') });
}

const TREND: Record<string, string> = { rising: '↑', falling: '↓', steady: '→' };
const MOON: Record<string, string> = {
  'New moon': '🌑',
  'Waxing crescent': '🌒',
  'First quarter': '🌓',
  'Waxing gibbous': '🌔',
  'Full moon': '🌕',
  'Waning gibbous': '🌖',
  'Last quarter': '🌗',
  'Waning crescent': '🌘',
};

/** The numbers of the hour of a catch: air, wind, pressure, water, flow, level, tide, moon. */
export function momentNumbers(a: Moment): [string, string][] {
  const t = i18n.t.bind(i18n);
  const w = a.weather ?? {};
  const water = a.water ?? {};
  const out: [string, string][] = [];
  if (w.air_f != null) out.push([w.sky || t('conditions.air'), `${Math.round(w.air_f)}°F`]);
  if (w.wind_mph != null) out.push([t('conditions.wind'), `${Math.round(w.wind_mph)} mph ${w.wind_from ?? ''}`.trim()]);
  if (w.pressure_hpa != null) out.push([t('posts.pressure'), `${Math.round(w.pressure_hpa)} ${TREND[w.pressure_trend ?? ''] ?? ''}`.trim()]);
  if (water.water_temp_f != null) out.push([t('posts.waterTemp'), `${Math.round(water.water_temp_f)}°F`]);
  if (water.flow_cfs != null) out.push([t('posts.flow'), `${Number(water.flow_cfs).toLocaleString()} cfs`]);
  if (water.level_ft != null) out.push([t('posts.level'), `${water.level_ft} ft`]);
  if (a.tide?.stage) out.push([t('posts.tide'), t(a.tide.stage === 'rising' ? 'posts.tideRising' : 'posts.tideFalling')]);
  if (a.moon) out.push([t('posts.moon'), `${MOON[a.moon.phase] ?? ''} ${a.moon.illumination}%`.trim()]);
  return out;
}

/** A post's numbers: those of the hour of the catch when the server has them, else the day's. */
export function postNumbers(p: Pick<Post, 'conditions'>): [string, string][] {
  const at = p.conditions.at_catch;
  if (at && (at.weather || at.water || at.tide)) return momentNumbers(at);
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
