import type { Candidate, Trip } from '@/services/api/plan-types';

export type WaterNote = {
  tone: 'ok' | 'warn' | 'bad';
  /** Copy keys under plan.water: the card's title and what to do. */
  title: string;
  say: string;
  wind?: { low: number; high: number; gust: number; wave: number | null };
  river?: { flow?: number; flowLow?: number; level?: number; levelUp?: number; station?: string };
  /** A charter: the captain decides on the day. */
  captain?: boolean;
};

/**
 * A boat, kayak or charter trip (owner 12/15): a reminder of the day's wind and waves from the forecast, never a check
 * (the web app's overview_cards.js boatNote). For a small boat gusts of 15 mph or waves of 2 ft call for care, 25 mph
 * or 4 ft are rough.
 */
function boatNote(spot: Candidate, method: string): WaterNote {
  const title = method === 'kayak' ? 'kayak' : 'boat';
  const captain = method === 'charter';
  const hours = spot.conditions?.weather?.hours ?? [];
  if (!hours.length) return { tone: 'warn', title, say: 'noForecast' };
  const winds = hours.map((h) => h.wind_mph).filter((v) => v !== undefined && v !== null);
  const gust = Math.max(...hours.map((h) => h.gust_mph ?? 0));
  const waves = (spot.conditions?.waves?.hours ?? []).map((w) => w.wave_ft ?? 0);
  const wave = waves.length ? Math.max(...waves) : null;
  const rough = gust >= 25 || (wave !== null && wave >= 4);
  const care = gust >= 15 || (wave !== null && wave >= 2);
  const say = rough ? (captain ? 'charterRough' : 'boatRough') : care ? (captain ? 'charterCare' : 'boatCare') : 'calm';
  const wind = { low: Math.min(...(winds.length ? winds : [0])), high: Math.max(0, ...winds), gust, wave };
  return { tone: rough ? 'bad' : care ? 'warn' : 'ok', title, say, wind, captain };
}

/**
 * A river trip, any way of fishing, or a trip the angler wades (owner 12/15; overview_cards.js wadeNote): the nearest
 * gauge's flow and level this week. Flow half again over the week's low, the level up a foot, or a flood alert is a
 * warning. No flood stage is known for a gauge, so only the change is judged.
 */
function riverNote(spot: Candidate, wade: boolean): WaterNote {
  const c = spot.conditions ?? {};
  const title = wade ? 'wade' : 'river';
  const values = (k: string) => {
    const s = c.river?.series?.[k];
    return (s?.week ?? s?.points ?? []).map((p) => p.value).filter((v) => typeof v === 'number');
  };
  const flow = values('flow');
  const stage = values('stage');
  const flood = [...(c.hazards ?? []), ...(c.cautions ?? [])].some((x) => /flood|洪水/i.test(x));
  if (!flow.length && !stage.length) return { tone: 'warn', title, say: flood ? 'flood' : wade ? 'noGaugeWade' : 'noGauge' };
  const flowNow = flow.at(-1);
  const levelNow = stage.at(-1);
  const flowLow = flow.length ? Math.min(...flow) : undefined;
  const levelUp = levelNow !== undefined ? levelNow - Math.min(...stage) : 0;
  const rising = (flowNow !== undefined && flowNow / Math.max(flowLow ?? 0, 1) >= 1.5) || levelUp >= 1;
  return {
    tone: flood || rising ? 'bad' : 'ok',
    title,
    say: flood ? 'flood' : rising ? (wade ? 'risingWade' : 'rising') : 'steady',
    river: { flow: flowNow, flowLow, level: levelNow, levelUp, station: c.river?.station },
  };
}

/** The wind-and-wave or river reminder for a plan's spot, or null when the trip needs neither. */
export function waterNote(spot: Candidate, trip: Trip = {}): WaterNote | null {
  const method = trip.method ?? '';
  if (['boat', 'kayak', 'charter'].includes(method)) return boatNote(spot, method);
  if (method === 'wade' || spot.water_type === 'river') return riverNote(spot, method === 'wade');
  return null;
}
