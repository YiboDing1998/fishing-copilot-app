import { request } from './client';

/** What hangs on the gear walls. */
export const GEAR_KINDS = ['rod', 'reel', 'line', 'lure', 'acc'] as const;
export const GEAR_TIERS = ['main', 'use', 'new'] as const;
/** Boats are parked in the garage's boat slots; the server keeps them as gear of kind "boat" with the type in `spec`. */
export const BOAT_TYPES = ['rowboat', 'canoe', 'kayak', 'jon', 'bass'] as const;
export type GearKind = (typeof GEAR_KINDS)[number];
export type GearTier = (typeof GEAR_TIERS)[number];
export type BoatType = (typeof BOAT_TYPES)[number];

/** The rows of a gear wall: rods on the top hooks, reels and line on the pegs, lures in a row, accessories on the shelf. */
export type WallGroup = 'rod' | 'mid' | 'lure' | 'acc';
export const groupOf = (kind: GearKind): WallGroup => (kind === 'reel' || kind === 'line' ? 'mid' : kind);
/** How many items one wall's row holds, and how many walls the garage has: the server's ROOM and WALLS (copilot/gear.py). */
export const WALL_SIZE: Record<WallGroup, number> = { rod: 4, mid: 6, lure: 8, acc: 6 };
export const WALLS = 4;

export type GearItem = {
  id: string;
  kind: GearKind;
  name: string;
  brand: string | null;
  model: string | null;
  spec: string | null;
  tier: GearTier;
  /** The wall it hangs on (0 = the first); null when every wall's row for its sort was full: then it is only in the list. */
  wall: number | null;
  created_at: number;
};
/** A boat picked from the catalog has its maker and model; one added as "other" has neither and is shown as its type. */
export type Boat = { id: string; type: BoatType; brand: string | null; model: string | null; created_at: number };

/** Wall level 1-4 from 0, 8, 20, 40 items on the walls; boats do not count (copilot/gear.py). */
export type GearWall = { count: number; level: number; next_level_at: number | null };
export type Garage = { items: GearItem[]; boats: Boat[]; wall: GearWall };

/** `wall` hangs it on that wall, and the server refuses when its row there is full; without it the server takes the first wall with room. */
export type GearInput = { kind: GearKind; name: string; brand?: string | null; model?: string | null; spec?: string | null; tier: GearTier; wall?: number };

type ServerItem = Omit<GearItem, 'kind' | 'wall'> & { kind: GearKind | 'boat'; wall?: number | null };

const isBoatType = (v: string | null): v is BoatType => (BOAT_TYPES as readonly string[]).includes(v ?? '');

/**
 * Splits the server's one list (in the saved order) into wall gear and boats. A boat type this app version has no
 * picture for is shown as a rowboat.
 */
function garage(data: { items?: ServerItem[]; wall?: GearWall }): Garage {
  const all = Array.isArray(data.items) ? data.items : [];
  // A server from before items had a wall (fishing-copilot-v2 before PR 167) sends none: its gear fills the walls in the
  // saved order, row by row, as the app showed it then. Delete `held` and the fill once that PR is deployed.
  const held: Record<WallGroup, number> = { rod: 0, mid: 0, lure: 0, acc: 0 };
  const items = all
    .filter((g): g is ServerItem & { kind: GearKind } => g.kind !== 'boat')
    .map((g): GearItem => {
      if (g.wall !== undefined) return { ...g, wall: g.wall };
      const group = groupOf(g.kind);
      const wall = Math.floor(held[group]++ / WALL_SIZE[group]);
      return { ...g, wall: wall < WALLS ? wall : null };
    });
  const boats = all
    .filter((g) => g.kind === 'boat')
    .map((g): Boat => ({ id: g.id, type: isBoatType(g.spec) ? g.spec : 'rowboat', brand: g.brand, model: g.model, created_at: g.created_at }));
  return { items, boats, wall: data.wall ?? { count: items.length, level: 1, next_level_at: 8 } };
}

export const gearApi = {
  async list(): Promise<Garage> {
    return garage(await request('/api/v1/me/gear'));
  },
  add(body: GearInput): Promise<GearItem> {
    return request('/api/v1/me/gear', { method: 'POST', body });
  },
  /** The server wants a name for every item: a boat's is its maker and model, or its type when it is not from the catalog. */
  addBoat(body: { type: BoatType; brand: string | null; model: string | null }): Promise<{ id: string }> {
    const name = body.brand && body.model ? `${body.brand} ${body.model}` : body.type;
    return request('/api/v1/me/gear', { method: 'POST', body: { kind: 'boat', name, brand: body.brand, model: body.model, spec: body.type } });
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
