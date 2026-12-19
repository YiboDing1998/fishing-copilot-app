import { request } from './client';

/** What hangs on the gear walls. */
export const GEAR_KINDS = ['rod', 'reel', 'line', 'lure', 'acc'] as const;
export const GEAR_TIERS = ['main', 'use', 'new'] as const;
/** Boats are parked in the garage's boat slots; the server keeps them as gear of kind "boat" with the type in `spec`. */
export const BOAT_TYPES = ['rowboat', 'canoe', 'kayak', 'jon', 'bass'] as const;
export type GearKind = (typeof GEAR_KINDS)[number];
export type GearTier = (typeof GEAR_TIERS)[number];
export type BoatType = (typeof BOAT_TYPES)[number];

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
export type Boat = { id: string; name: string; type: BoatType; created_at: number };

/** Wall level 1-4 from 0, 8, 20, 40 items on the walls; boats do not count (copilot/gear.py). */
export type GearWall = { count: number; level: number; next_level_at: number | null };
export type Garage = { items: GearItem[]; boats: Boat[]; wall: GearWall };

export type GearInput = { kind: GearKind; name: string; brand?: string | null; model?: string | null; spec?: string | null; tier: GearTier };

type ServerItem = Omit<GearItem, 'kind'> & { kind: GearKind | 'boat' };

const isBoatType = (v: string | null): v is BoatType => (BOAT_TYPES as readonly string[]).includes(v ?? '');

/**
 * Splits the server's one list (in the saved order) into wall gear and boats. A boat type this app version has no
 * picture for is shown as a rowboat.
 */
function garage(data: { items?: ServerItem[]; wall?: GearWall }): Garage {
  const all = Array.isArray(data.items) ? data.items : [];
  const items = all.filter((g): g is GearItem => g.kind !== 'boat');
  const boats = all
    .filter((g) => g.kind === 'boat')
    .map((g): Boat => ({ id: g.id, name: g.name, type: isBoatType(g.spec) ? g.spec : 'rowboat', created_at: g.created_at }));
  return { items, boats, wall: data.wall ?? { count: items.length, level: 1, next_level_at: 8 } };
}

export const gearApi = {
  async list(): Promise<Garage> {
    return garage(await request('/api/v1/me/gear'));
  },
  add(body: GearInput): Promise<GearItem> {
    return request('/api/v1/me/gear', { method: 'POST', body });
  },
  addBoat(body: { name: string; type: BoatType }): Promise<{ id: string }> {
    return request('/api/v1/me/gear', { method: 'POST', body: { kind: 'boat', name: body.name, spec: body.type } });
  },
  update(id: string, body: Partial<GearInput>): Promise<GearItem> {
    return request(`/api/v1/me/gear/${encodeURIComponent(id)}`, { method: 'PATCH', body });
  },
  /**
   * Saves an order: the ids of all wall gear as dragged, or of all boats (the first three are parked). The server
   * moves only the ids sent, so the two orders do not disturb each other. Answers like list().
   */
  async order(ids: string[]): Promise<Garage> {
    return garage(await request('/api/v1/me/gear/order', { method: 'PUT', body: { ids } }));
  },
  /** Removes wall gear or a boat. */
  remove(id: string): Promise<void> {
    return request(`/api/v1/me/gear/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },
};
