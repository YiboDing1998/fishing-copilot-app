import type { RarityTier } from '@/theme';
import { request } from './client';

/** How a species shows inside catches, cards and lists (copilot/catalog.py summary()). Names follow Accept-Language. */
export type SpeciesSummary = {
  code: string;
  card_no: number;
  name: string;
  family: { code: string; name: string; color: string };
  rarity: RarityTier;
};

export type Species = SpeciesSummary & {
  scientific_name: string;
  typical_length_cm: number;
  trophy_length_cm: number;
  max_length_cm: number;
};

export type Catch = {
  id: string;
  species: SpeciesSummary;
  caught_at: string;
  length_cm: number | null;
  weight_g: number | null;
  water: string | null;
  bait: string | null;
  notes: string | null;
  released: boolean | null;
  xp_awarded: number | null;
  created_at: string;
};

export type Card = {
  species: SpeciesSummary;
  owned: boolean;
  level: number | null;
  xp: number | null;
  level_start_xp: number | null;
  next_level_xp: number | null;
  catches_count: number;
  best_length_cm: number | null;
  first_caught_at: string | null;
  latest: Catch[];
};

export type Collection = {
  summary: { owned: number; total: number; by_rarity: { rarity: RarityTier; owned: number; total: number }[] };
  cards: Card[];
};

export type CardEvent = {
  unlocked: boolean;
  xp_delta: number;
  level_before: number;
  level_after: number;
  breakdown: { rule: string; xp: number; label: string }[];
};

export type NewCatch = {
  species_code: string;
  caught_at: string;
  length_cm?: number | null;
  weight_g?: number | null;
  water?: string | null;
  bait?: string | null;
  notes?: string | null;
  released?: boolean | null;
};

const arr = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

export const collectionApi = {
  async species(): Promise<Species[]> {
    return arr<Species>((await request<{ items?: Species[] }>('/api/v1/species')).items);
  },
  async collection(): Promise<Collection> {
    const data = await request<Partial<Collection>>('/api/v1/collection');
    return {
      summary: {
        owned: data.summary?.owned ?? 0,
        total: data.summary?.total ?? 0,
        by_rarity: arr(data.summary?.by_rarity),
      },
      cards: arr<Card>(data.cards).map((c) => ({ ...c, latest: arr(c.latest) })),
    };
  },
  logCatch(body: NewCatch): Promise<{ catch: Catch; card_event: CardEvent }> {
    return request('/api/v1/catches', { method: 'POST', body });
  },
  async myCatches(species?: string): Promise<Catch[]> {
    const q = species ? `?species=${encodeURIComponent(species)}` : '';
    return arr<Catch>((await request<{ items?: Catch[] }>(`/api/v1/me/catches${q}`)).items);
  },
  removeCatch(id: string): Promise<void> {
    return request(`/api/v1/catches/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
