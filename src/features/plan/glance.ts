import type { Candidate, JobState, Recommendation } from '@/services/api/plan-types';

/** One short answer of the Overview: which tile, its big value and its line (copy keys under plan.glance, with their numbers). */
export type Tile = {
  id: 'air' | 'wind' | 'rain' | 'legal' | 'reports' | 'doable';
  tone?: 'ok' | 'warn' | 'bad';
  value: string | { key: string; count?: number };
  caption: { key: string; [name: string]: string | number }[];
};

/** The hour of day of "07:30" or "2026-12-25T07:30", as a number (7.5). */
export function hourOf(v?: string): number | null {
  const m = /(\d{1,2}):(\d{2})/.exec(v ?? '');
  return m ? Number(m[1]) + Number(m[2]) / 60 : null;
}

const has = (v: number | null | undefined): v is number => v !== null && v !== undefined;
const span = (values: (number | undefined)[]) => {
  const v = values.filter(has).map(Math.round);
  return v.length ? [...new Set([Math.min(...v), Math.max(...v)])] : [];
};
const degrees = (values: (number | undefined)[]) =>
  span(values)
    .map((v, i, all) => (i === all.length - 1 ? `${v}°` : v))
    .join('–');

const SEASON: Record<string, [string, Tile['tone']]> = { open: ['open', 'ok'], catch_and_release: ['release', 'warn'], closed: ['closed', 'bad'] };

/** The plan at a glance (the web app's overview_cards.js glance): the weather in the fishing window, legal, reports, doable. */
export function glance(state: JobState, spot: Candidate, rec: Recommendation, ago: (day: string) => string): Tile[] {
  const tiles: Tile[] = [];
  const weather = spot.conditions?.weather;
  const all = weather?.hours ?? [];
  const from = hourOf(rec.window ? rec.window.start : weather?.sun?.sunrise);
  const to = hourOf(rec.window ? rec.window.end : weather?.sun?.sunset);
  const inWindow = all.filter((h) => {
    const t = hourOf(h.time);
    return t !== null && from !== null && to !== null && t >= Math.floor(from) && t <= to;
  });
  const hours = inWindow.length ? inWindow : all;
  if (hours.length) {
    const temps = hours.map((h) => h.temp_f).filter(has);
    if (temps.length)
      tiles.push({
        id: 'air',
        value: `${Math.round(temps.reduce((a, b) => a + b, 0) / temps.length)}°`,
        caption: [{ key: 'airRange', range: degrees(temps), feels: degrees(hours.map((h) => h.feels_f)) }],
      });
    const gust = Math.max(...hours.map((h) => h.gust_mph ?? 0));
    tiles.push({
      id: 'wind',
      tone: gust >= 25 ? 'warn' : undefined,
      value: `${span(hours.map((h) => h.wind_mph)).join('–')} mph`,
      caption: [{ key: 'gusts', gust: Math.round(gust) }],
    });
    const rain = Math.max(...hours.map((h) => h.rain_chance ?? 0));
    tiles.push({
      id: 'rain',
      tone: rain >= 60 ? 'warn' : undefined,
      value: `${rain}%`,
      caption: inWindow.length ? [{ key: 'inWindow' }, { key: 'dayMax', max: Math.max(...all.map((h) => h.rain_chance ?? 0)) }] : [{ key: 'today' }],
    });
  }
  const reg = spot.regulation ?? {};
  const [season, tone] = SEASON[reg.season_on_trip_date ?? ''] ?? ['notConfirmed', 'warn'];
  const rules = reg.emergency_review?.matches?.length ?? 0;
  const keep = reg.glance?.daily_limit;
  tiles.push({
    id: 'legal',
    tone,
    value: { key: season },
    caption: [
      ...(keep ? [{ key: 'keep', limit: keep }] : []),
      reg.emergency_review?.state !== 'reviewed' ? { key: 'emergencyUnread' } : rules ? { key: 'emergency', count: rules } : { key: 'noEmergency' },
    ],
  });
  const reports = state.reports ?? [];
  const fresh = reports.filter((r) => ['recent', 'this_season'].includes(r.category ?? '')).length;
  const last = reports
    .map((r) => r.posted_date)
    .filter(Boolean)
    .sort()
    .at(-1);
  tiles.push({
    id: 'reports',
    tone: fresh ? 'ok' : 'warn',
    value: { key: 'recent', count: fresh },
    caption: [last ? { key: 'latest', ago: ago(last) } : { key: 'noReports' }],
  });
  const needs = spot.feasibility?.requirements ?? [];
  const verdict = spot.feasibility?.verdict;
  if (needs.length && verdict !== 'unchecked') {
    const met = needs.filter((r) => r.verdict === 'met').length;
    tiles.push({
      id: 'doable',
      tone: verdict === 'feasible' ? 'ok' : verdict === 'infeasible' ? 'bad' : 'warn',
      value: `${met}/${needs.length}`,
      caption: [met < needs.length ? { key: 'toCheck', count: needs.length - met } : { key: 'allMet' }],
    });
  }
  return tiles;
}
