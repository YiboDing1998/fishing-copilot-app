import { request } from './client';
import type { Trip, VerdictKind } from './plan-types';

/** A followed spot as the Today and Following pages show it (copilot/watch_routes.py summary()). */
export type Watch = {
  id: string;
  conversation_id: string;
  trip: Trip;
  fishery: string;
  job_id: string | null;
  last_date: string;
  kind: VerdictKind | '';
  window: { start: string; end: string } | null;
  summary: string;
  primary: string;
  primary_status: string;
  changes: string[];
  emergency: { title: string; url: string }[];
  /** [lat, lon] of the water when the plan found one (the Map tab's gold stars). */
  point: [number, number] | null;
};

export type TodayData = {
  watches: Watch[];
  notices: { water: string; count: number; conversation_id: string }[];
  statewide: { count: number; url: string } | null;
};

const arr = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

function toWatch(raw: Partial<Watch>): Watch {
  return {
    id: String(raw.id ?? ''),
    conversation_id: String(raw.conversation_id ?? ''),
    trip: raw.trip ?? {},
    fishery: raw.fishery ?? '',
    job_id: raw.job_id ?? null,
    last_date: raw.last_date ?? '',
    kind: raw.kind ?? '',
    window: raw.window ?? null,
    summary: raw.summary ?? '',
    primary: raw.primary ?? '',
    primary_status: raw.primary_status ?? '',
    changes: arr(raw.changes),
    emergency: arr(raw.emergency),
    point: Array.isArray(raw.point) && raw.point.length === 2 ? raw.point : null,
  };
}

/** Same rule as the server: one followed plan per water + fish. */
export function fisheryKey(trip: Trip): string {
  return `${(trip.waterbody || trip.location || '').toLowerCase()}|${(trip.species || '').toLowerCase()}`;
}

export const watchesApi = {
  async list(): Promise<Watch[]> {
    const data = await request<{ watches?: Partial<Watch>[] }>('/api/watches');
    return arr<Partial<Watch>>(data.watches).map(toWatch);
  },
  async today(): Promise<TodayData> {
    const data = await request<{ watches?: Partial<Watch>[]; notices?: TodayData['notices']; statewide?: TodayData['statewide'] }>('/api/today');
    return { watches: arr<Partial<Watch>>(data.watches).map(toWatch), notices: arr(data.notices), statewide: data.statewide ?? null };
  },
  follow(jobId: string): Promise<{ id: string }> {
    return request('/api/watches', { method: 'POST', body: { job_id: jobId } });
  },
  unfollow(id: string): Promise<{ ok: boolean }> {
    return request(`/api/watches/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
