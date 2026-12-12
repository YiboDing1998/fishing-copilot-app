/** Map and water pages of the community service (backend doc 9.1–9.4). */
import { query, v1, type Paged } from './v1-client';

export type WaterKind = 'lake' | 'reservoir' | 'pond' | 'river' | 'bay';
export const WATER_KINDS: WaterKind[] = ['lake', 'reservoir', 'pond', 'river', 'bay'];
export type Point = { lat: number; lng: number };
export type SpeciesRef = { id: string; name: string };
export type SpeciesSummary = SpeciesRef & { code: string; card_no: number; family: string; rarity: 'R' | 'SR' | 'SSR' | 'UR' };
export type BiteLabel = 'poor' | 'fair' | 'good' | 'great';

export type WaterCard = {
  id: string;
  name: string;
  kind: WaterKind;
  location: Point;
  county: string | null;
  state: string;
  distance_m: number | null;
  catches_count: number;
  new_catches_7d: number;
  top_species: SpeciesRef[];
  cover_url: string | null;
  bite_score: number | null;
  advisory_level: 'caution' | 'danger' | null;
};

export type MapWaters = Paged<WaterCard> & { summary: { waters_count: number; catches_count: number } };

export type Advisory = {
  id: string;
  kind: 'hab' | 'closure' | 'emergency_rule' | 'weather';
  severity: 'info' | 'caution' | 'danger';
  title: string;
  body: string | null;
  source_url: string;
  starts_at: string | null;
  ends_at: string | null;
};

export type WaterDetail = Omit<WaterCard, 'distance_m' | 'catches_count' | 'new_catches_7d' | 'top_species' | 'cover_url' | 'bite_score' | 'advisory_level'> & {
  description: string | null;
  tier: 1 | 2;
  stats: { catches_count: number; anglers_count: number; big_fish_count: number; new_catches_7d: number; last_catch_at: string | null };
  top_species: { species: SpeciesSummary; catches_count: number; big_fish_count: number; best_length_cm: number | null; last_caught_at: string | null }[];
  advisories: Advisory[];
  bite: { score: number; label: BiteLabel; slot_start: string } | null;
  access: { spots_count: number; has_boat_launch: boolean } | null;
  last_stocking: { species: SpeciesSummary; stocked_on: string; fish_count: number } | null;
  attribution: { name: string; url: string }[];
};

export type BaitStat = { bait: { id: string; code: string; name: string; category: 'lure' | 'bait' | 'fly' }; catches_count: number; share: number };

/** A map view as the API takes it: west,south,east,north, at most 5° each way. */
export type Box = { west: number; south: number; east: number; north: number };
export const MAX_SPAN = 5;

export function bboxParam(box: Box): string {
  // Keep the view inside the API's limit by trimming around its centre.
  const cx = (box.west + box.east) / 2;
  const cy = (box.south + box.north) / 2;
  const half = MAX_SPAN / 2 - 0.001;
  const w = Math.max(-180, Math.max(box.west, cx - half));
  const e = Math.min(180, Math.min(box.east, cx + half));
  const s = Math.max(-85, Math.max(box.south, cy - half));
  const n = Math.min(85, Math.min(box.north, cy + half));
  return [w, s, e, n].map((v) => v.toFixed(5)).join(',');
}

export const mapApi = {
  waters(box: Box, opts: { kind?: WaterKind | null; near?: Point | null; cursor?: string | null } = {}) {
    return v1<MapWaters>(
      `/map/waters${query({ bbox: bboxParam(box), kind: opts.kind, lat: opts.near?.lat, lng: opts.near?.lng, cursor: opts.cursor, limit: 30 })}`,
    );
  },
  water(id: string) {
    return v1<WaterDetail>(`/waters/${encodeURIComponent(id)}`);
  },
  baits(id: string) {
    return v1<{ data: BaitStat[] }>(`/waters/${encodeURIComponent(id)}/baits`);
  },
};
