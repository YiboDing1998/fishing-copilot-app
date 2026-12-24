/**
 * Conditions tab, pure logic (the web app's wx_logic.js): moon rise / set and solunar periods worked out from
 * astronomy, pressure and flow trends from the readings the server sent, and which cards lead for each kind of water.
 * Nothing here makes up a reading: every value is computed from data already collected, or left out.
 */
import { currentLocale } from '@/i18n';
import type { Conditions, HourlyWeather, JobState, TimedPoint } from '@/services/api/plan-types';

type Weather = NonNullable<Conditions['weather']>;

const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const J1970 = 2440588;
const J2000 = 2451545;
const TILT = RAD * 23.4397;

/** Moon position (the Astronomical Almanac's low-precision series, about 0.3°): geocentric altitude and parallax. */
function moonPlace(ms: number, lat: number, lon: number) {
  const d = ms / DAY_MS - 0.5 + J1970 - J2000;
  const T = d / 36525;
  const s = (x: number) => Math.sin(RAD * x);
  const c = (x: number) => Math.cos(RAD * x);
  const lam =
    RAD *
    (218.32 +
      481267.881 * T +
      6.29 * s(135.0 + 477198.87 * T) -
      1.27 * s(259.3 - 413335.36 * T) +
      0.66 * s(235.7 + 890534.22 * T) +
      0.21 * s(269.9 + 954397.74 * T) -
      0.19 * s(357.5 + 35999.05 * T) -
      0.11 * s(186.5 + 966404.03 * T));
  const bet = RAD * (5.13 * s(93.3 + 483202.02 * T) + 0.28 * s(228.2 + 960400.89 * T) - 0.28 * s(318.3 + 6003.15 * T) - 0.17 * s(217.6 - 407332.21 * T));
  const par =
    0.9508 + 0.0518 * c(135.0 + 477198.87 * T) + 0.0095 * c(259.3 - 413335.36 * T) + 0.0078 * c(235.7 + 890534.22 * T) + 0.0028 * c(269.9 + 954397.74 * T);
  const ra = Math.atan2(Math.sin(lam) * Math.cos(TILT) - Math.tan(bet) * Math.sin(TILT), Math.cos(lam));
  const dec = Math.asin(Math.sin(bet) * Math.cos(TILT) + Math.cos(bet) * Math.sin(TILT) * Math.sin(lam));
  const H = RAD * (280.46061837 + 360.98564736629 * d) + RAD * lon - ra;
  const phi = RAD * lat;
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD;
  return { alt, par };
}

export type MoonDay = { path: { t: number; alt: number }[]; rise: number | null; set: number | null; transit: number | null; underfoot: number | null };

/** One local day (offset like "-08:00"): moonrise, moonset, moon overhead and underfoot, and its path for drawing. */
export function moonDay(ymd: string, offset: string, lat?: number, lon?: number): MoonDay | null {
  if (typeof lat !== 'number' || typeof lon !== 'number' || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const start = Date.parse(`${ymd}T00:00:00${offset || 'Z'}`);
  if (!Number.isFinite(start)) return null;
  const path: { t: number; alt: number; gap: number }[] = [];
  // Rise and set: the upper limb on the horizon with refraction, geocentric altitude 0.7275 × parallax − 0.5667°.
  for (let t = start; t <= start + DAY_MS; t += 5 * 60_000) {
    const m = moonPlace(t, lat, lon);
    path.push({ t, alt: m.alt - m.par * Math.cos(RAD * m.alt), gap: m.alt - (0.7275 * m.par - 0.5667) });
  }
  const out: MoonDay = { path, rise: null, set: null, transit: null, underfoot: null };
  let hi = path[0];
  let lo = path[0];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    if (a.gap < 0 && b.gap >= 0 && out.rise === null) out.rise = a.t + (b.t - a.t) * (-a.gap / (b.gap - a.gap));
    if (a.gap >= 0 && b.gap < 0 && out.set === null) out.set = a.t + (b.t - a.t) * (a.gap / (a.gap - b.gap));
    if (b.alt > hi.alt) hi = b;
    if (b.alt < lo.alt) lo = b;
  }
  // A peak at the edge of the day belongs to yesterday or tomorrow.
  const inside = (p: (typeof path)[number]) => p !== path[0] && p !== path[path.length - 1];
  if (inside(hi)) out.transit = hi.t;
  if (inside(lo)) out.underfoot = lo.t;
  return out;
}

export type Solunar = { kind: 'major' | 'minor'; start: number; end: number; at: number };

/** Solunar periods (John Alden Knight): major = moon overhead / underfoot ±1 h, minor = moonrise / moonset ±30 min. */
export function solunar(moon: MoonDay | null): Solunar[] {
  if (!moon) return [];
  const list: Solunar[] = [];
  const add = (t: number | null, half: number, kind: Solunar['kind']) => {
    if (t !== null) list.push({ kind, start: t - half, end: t + half, at: t });
  };
  add(moon.transit, 3_600_000, 'major');
  add(moon.underfoot, 3_600_000, 'major');
  add(moon.rise, 1_800_000, 'minor');
  add(moon.set, 1_800_000, 'minor');
  return list.sort((a, b) => a.at - b.at);
}

export type PressureTrend = { change: number; direction: 'rising' | 'falling' | 'steady'; size: 'steady' | 'slow' | 'fast' };

/** Barometric trend over the 3 hours before a moment (hPa per 3 h): steady under 1, fast at 3 or more. */
export function pressureTrend(hours: HourlyWeather[], atMs: number): PressureTrend | null {
  const rows = hours
    .map((h) => ({ t: Date.parse(h.time), v: h.pressure_hpa }))
    .filter((r): r is { t: number; v: number } => Number.isFinite(r.t) && typeof r.v === 'number')
    .sort((a, b) => a.t - b.t);
  if (rows.length < 2) return null;
  const near = (t: number) => rows.reduce((best, r) => (Math.abs(r.t - t) < Math.abs(best.t - t) ? r : best), rows[0]);
  let now = near(Number.isFinite(atMs) ? atMs : rows[rows.length - 1].t);
  let before = near(now.t - 3 * 3_600_000);
  if (before === now) {
    before = rows[0];
    now = rows[Math.min(rows.length - 1, 3)];
  }
  const apart = (now.t - before.t) / 3_600_000;
  if (apart <= 0) return null;
  const change = ((now.v - before.v) * 3) / apart;
  const size = Math.abs(change) < 1 ? 'steady' : Math.abs(change) < 3 ? 'slow' : 'fast';
  return { change: Math.round(change * 10) / 10, direction: size === 'steady' ? 'steady' : change > 0 ? 'rising' : 'falling', size };
}

export type SeriesTrend = { pct: number; hours: number; direction: 'rising' | 'falling' | 'steady' };

/** A river series' trend: the latest reading against the one about 24 hours earlier (±5% counts as steady). */
export function seriesTrend(points: TimedPoint[]): SeriesTrend | null {
  const rows = points.map((p) => ({ t: Date.parse(p.time), v: p.value })).filter((p) => Number.isFinite(p.t) && typeof p.v === 'number');
  if (rows.length < 2) return null;
  const last = rows[rows.length - 1];
  const ago = rows.reduce((best, p) => (Math.abs(p.t - (last.t - DAY_MS)) < Math.abs(best.t - (last.t - DAY_MS)) ? p : best), rows[0]);
  if (ago === last || !ago.v) return null;
  const pct = Math.round(((last.v - ago.v) / Math.abs(ago.v)) * 100);
  return { pct, hours: Math.round((last.t - ago.t) / 3_600_000), direction: Math.abs(pct) < 5 ? 'steady' : pct > 0 ? 'rising' : 'falling' };
}

export type CardKey = 'hero' | 'river' | 'tide' | 'waves' | 'hourly' | 'trend' | 'water_quality' | 'sky';
export type WaterKind = 'river' | 'tidal_river' | 'lake' | 'coast' | 'unknown';
const ORDER: Record<WaterKind, CardKey[]> = {
  river: ['river', 'hourly', 'trend', 'water_quality', 'sky'],
  tidal_river: ['tide', 'river', 'hourly', 'trend', 'water_quality', 'sky'],
  lake: ['hourly', 'trend', 'water_quality', 'sky'],
  coast: ['tide', 'waves', 'hourly', 'trend', 'sky'],
  unknown: ['river', 'tide', 'waves', 'hourly', 'trend', 'water_quality', 'sky'],
};
export type ChartKind = 'temp' | 'wind' | 'pressure' | 'rain';

/** Which cards lead for each kind of water; lakes and the coast open the weather chart on wind, rivers on temperature. */
export function layout(water?: string): { kind: WaterKind; cards: CardKey[]; firstChart: ChartKind } {
  const kind = (water && water in ORDER ? water : 'unknown') as WaterKind;
  return { kind, cards: ['hero', ...ORDER[kind]], firstChart: ['lake', 'coast', 'tidal_river'].includes(kind) ? 'wind' : 'temp' };
}

type TideEvent = { t: number; h: number };
export type TidePoint = { height: number; rising: boolean; next: TideEvent; from: TideEvent };

/** Tide height between NOAA's predicted highs and lows on the usual half-cosine shape; only between two events. */
export function tideAt(events: { time: string; height_ft?: number }[], ms: number): TidePoint | null {
  const ev = events
    .map((e) => ({ t: Date.parse(String(e.time).replace(' ', 'T')), h: e.height_ft }))
    .filter((e): e is TideEvent => Number.isFinite(e.t) && typeof e.h === 'number')
    .sort((a, b) => a.t - b.t);
  for (let i = 1; i < ev.length; i++) {
    const a = ev[i - 1];
    const b = ev[i];
    if (ms >= a.t && ms <= b.t) {
      const f = (ms - a.t) / (b.t - a.t);
      return { height: a.h + ((b.h - a.h) * (1 - Math.cos(Math.PI * f))) / 2, rising: b.h > a.h, next: b, from: a };
    }
  }
  return null;
}

export const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
export const fmt = (v: number | null | undefined, digits = 0) =>
  num(v) ? v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '—';
export const inHg = (hpa?: number) => (num(hpa) ? hpa / 33.8638866667 : null);
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const bearing = (deg?: number) => (num(deg) ? COMPASS[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16] : '');

export type Unit = 'F' | 'C';

export type Kit = ReturnType<typeof wxKit>;

/**
 * Unit and clock for one spot. Times are shown at the spot's own UTC offset (taken from the forecast, e.g. "-08:00"),
 * so a Texas spot reads in Central time even on a phone set to Pacific.
 */
export function wxKit(unit: Unit, offset: string) {
  const m = /^([+-])(\d{2}):(\d{2})$/.exec(offset);
  const shift = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) * 60_000 : 0;
  const tv = (f?: number | null) => (num(f) ? (unit === 'C' ? ((f - 32) * 5) / 9 : f) : null);
  return {
    unit,
    offset,
    tv,
    deg: `°${unit}`,
    /** Text written by the server in °F ("50 °F", "48–52 °F") follows the chosen unit too. */
    degText: (text: string) =>
      unit === 'F'
        ? text
        : text.replace(
            /(-?\d+(?:\.\d+)?)(?:\s*[–-]\s*(-?\d+(?:\.\d+)?))?\s*°F/g,
            (_m, a: string, b?: string) => `${Math.round(tv(+a) ?? 0)}${b !== undefined ? '–' + Math.round(tv(+b) ?? 0) : ''} °C`,
          ),
    time: (value: number | string, options?: Intl.DateTimeFormatOptions) => {
      const ms = typeof value === 'number' ? value : Date.parse(value);
      if (!Number.isFinite(ms)) return '';
      return new Date(ms + shift).toLocaleString(currentLocale(), { ...(options ?? { hour: 'numeric', minute: '2-digit' }), timeZone: 'UTC' });
    },
  };
}

const SNOW_CODES = [71, 73, 75, 77, 85, 86];
const FOG_CODES = [45, 48];
export type Advice = { key: string; values?: Record<string, number> };

/**
 * The tips under the weather summary (owner 12/20; the web app's wx_logic.js advice): they follow the hours the user
 * will fish (the window, else daylight) and tell snow apart from rain. Copy keys under wx.advice, most important first.
 */
export function advice(hours: HourlyWeather[], win: { start: number; end: number } | null, weather: Weather = {}): Advice[] {
  const at = (h: HourlyWeather) => Date.parse(h.time);
  const rise = Date.parse(weather.sun?.sunrise ?? '');
  const set = Date.parse(weather.sun?.sunset ?? '');
  const inWin = win ? hours.filter((h) => at(h) >= win.start && at(h) < win.end) : [];
  const day = hours.filter((h) => !(at(h) < rise || at(h) > set));
  const span = inWin.length ? inWin : day.length ? day : hours;
  const vals = (k: 'snow_in' | 'liquid_in' | 'rain_in' | 'rain_chance' | 'feels_f' | 'temp_f' | 'wind_mph' | 'gust_mph') => span.map((h) => h[k]).filter(num);
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const when = inWin.length ? 'Window' : 'Day';
  const out: Advice[] = [];

  const snow = sum(vals('snow_in'));
  const snowy = snow > 0 || span.some((h) => SNOW_CODES.includes(h.code ?? -1));
  // Plans saved before 12/20 have no liquid_in: their rain_in counts snow too, so it says nothing on a snowy day.
  const rain = vals('liquid_in').length ? sum(vals('liquid_in')) : snowy ? 0 : sum(vals('rain_in'));
  const chance = Math.max(0, ...vals('rain_chance'));
  const feels = Math.min(...vals('feels_f')); // Infinity without readings: no tip
  const hot = Math.max(...vals('temp_f'));
  const wind = vals('wind_mph').length ? sum(vals('wind_mph')) / vals('wind_mph').length : null;

  if (snowy) out.push(snow >= 0.1 ? { key: `snow${when}Inches`, values: { inches: r1(snow) } } : { key: `snow${when}` });
  if (feels <= 32) out.push({ key: 'freezing' });
  else if (feels < 45) out.push({ key: 'cold' });
  else if (feels < 55) out.push({ key: 'cool' });
  else if (hot >= 85) out.push({ key: 'hot' });
  if (rain >= 0.1 || (chance >= 60 && !snowy)) out.push({ key: `rain${when}` }); // on a snowy day the chance is the snow's
  else if (chance >= 30 && !snowy) out.push({ key: `showers${when}`, values: { chance: Math.round(chance) } });
  if (wind !== null && wind >= 15) out.push({ key: 'windy', values: { wind: Math.round(wind) } });
  else if (wind !== null && wind <= 4 && Math.max(0, ...vals('gust_mph')) < 10) out.push({ key: 'calm' });
  if (span.some((h) => FOG_CODES.includes(h.code ?? -1))) out.push({ key: 'fog' });
  const trend = span.length ? pressureTrend(hours, at(span[0])) : null;
  if (trend?.direction === 'falling') out.push({ key: 'falling' });
  else if (trend?.direction === 'rising' && trend.size === 'fast') out.push({ key: 'rising' });
  if (win && (win.start >= set || win.end <= rise)) out.push({ key: 'dark' });
  const pastSnow = weather.past_72h_snow_in ?? 0;
  const pastRain = weather.past_72h_rain_in ?? 0;
  if (pastSnow >= 0.5) out.push({ key: 'pastSnow', values: { inches: r1(pastSnow) } });
  else if (pastRain >= 1) out.push({ key: 'pastRain', values: { inches: pastRain } });
  return out;
}

/** The fishing window on the trip day as epoch ms, using the forecast's own UTC offset. */
export function windowMs(state: Pick<JobState, 'recommendation' | 'trip'>, offset: string) {
  const w = state.recommendation?.window;
  const date = state.trip?.date;
  if (!w || !date) return null;
  const start = Date.parse(`${date}T${w.start}:00${offset}`);
  const end = Date.parse(`${date}T${w.end}:00${offset}`);
  return Number.isFinite(start) && Number.isFinite(end) ? { start, end } : null;
}
