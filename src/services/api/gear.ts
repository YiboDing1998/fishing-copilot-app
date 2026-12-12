import { request } from './client';

export const GEAR_KINDS = ['rod', 'reel', 'line', 'lure', 'acc'] as const;
export const GEAR_TIERS = ['main', 'use', 'new'] as const;
export type GearKind = (typeof GEAR_KINDS)[number];
export type GearTier = (typeof GEAR_TIERS)[number];

export type GearItem = {
  id: string;
  kind: GearKind;
  name: string;
  brand: string | null;
  model: string | null;
  spec: string | null;
  tier: GearTier;
  created_at: number;
};

/** Wall level 1-4 from 0, 8, 20, 40 items (copilot/gear.py). */
export type GearWall = { count: number; level: number; next_level_at: number | null };

export type GearInput = { kind: GearKind; name: string; brand?: string | null; model?: string | null; spec?: string | null; tier: GearTier };

export const gearApi = {
  async list(): Promise<{ items: GearItem[]; wall: GearWall }> {
    const data = await request<{ items?: GearItem[]; wall?: GearWall }>('/api/v1/me/gear');
    const items = Array.isArray(data.items) ? data.items : [];
    return { items, wall: data.wall ?? { count: items.length, level: 1, next_level_at: 8 } };
  },
  add(body: GearInput): Promise<GearItem> {
    return request('/api/v1/me/gear', { method: 'POST', body });
  },
  update(id: string, body: Partial<GearInput>): Promise<GearItem> {
    return request(`/api/v1/me/gear/${encodeURIComponent(id)}`, { method: 'PATCH', body });
  },
  /** Saves the wall order (all ids, as dragged); answers like list(). */
  async order(ids: string[]): Promise<{ items: GearItem[]; wall: GearWall }> {
    const data = await request<{ items?: GearItem[]; wall?: GearWall }>('/api/v1/me/gear/order', { method: 'PUT', body: { ids } });
    const items = Array.isArray(data.items) ? data.items : [];
    return { items, wall: data.wall ?? { count: items.length, level: 1, next_level_at: 8 } };
  },
  remove(id: string): Promise<void> {
    return request(`/api/v1/me/gear/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
