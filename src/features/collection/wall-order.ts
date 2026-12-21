import type { GearItem, GearKind } from '@/services/api/gear';

/** Where gear hangs: rods on the top hooks, reels and line on the pegs, lures in a row, accessories on the shelf. */
export type WallGroup = 'rod' | 'mid' | 'lure' | 'acc';
export type Slot = { group: WallGroup; index: number; x: number; y: number; w: number; h: number };

export const groupOf = (kind: GearKind): WallGroup => (kind === 'reel' || kind === 'line' ? 'mid' : kind);

/** The wall's slots for a wall `w` wide and `height` tall (the mini wall on the Me page has the rods only). */
export function wallSlots(w: number, height: number, mini?: boolean): Slot[] {
  const row = (group: WallGroup, n: number, at: (i: number) => Omit<Slot, 'group' | 'index'>) =>
    Array.from({ length: n }, (_, i) => ({ group, index: i, ...at(i) }));
  const rods = row('rod', WALL_SIZE.rod, (i) => ({ x: w * 0.04, y: 18 + i * 33, w: w * 0.92, h: 24 }));
  if (mini) return rods;
  return [
    ...rods,
    ...row('mid', WALL_SIZE.mid, (i) => ({ x: w * (0.04 + i * 0.158), y: 160, w: w * 0.135, h: 70 })),
    ...row('lure', WALL_SIZE.lure, (i) => ({ x: w * (0.045 + i * 0.116), y: 256, w: w * 0.085, h: 74 })),
    ...row('acc', WALL_SIZE.acc, (i) => ({ x: w * (0.04 + i * 0.158), y: height - 32 - 72, w: w * 0.135, h: 72 })),
  ];
}

/** How many items of each group one wall holds. */
export const WALL_SIZE: Record<WallGroup, number> = { rod: 4, mid: 6, lure: 8, acc: 6 };
/**
 * The garage has four gear walls: two on the back wall, one behind each boat bay, then one on the left wall and one on
 * the right. Gear past the fourth wall is only in the list under the wall.
 */
export const WALLS = 4;

/** Each group's items, in the saved order, fill wall 0, then wall 1, and so on; `wall` picks which one to hang. */
export function hangOnWall(items: GearItem[], slots: Slot[], wall = 0): { item: GearItem; slot: Slot }[] {
  const out: { item: GearItem; slot: Slot }[] = [];
  (['rod', 'mid', 'lure', 'acc'] as const).forEach((group) => {
    const free = slots.filter((s) => s.group === group);
    const first = wall * WALL_SIZE[group];
    items
      .filter((g) => groupOf(g.kind) === group)
      .slice(first, first + WALL_SIZE[group])
      .forEach((item, i) => free[i] && out.push({ item, slot: free[i] }));
  });
  return out;
}

/**
 * The gear order after dropping `id` on slot `index` of its group on wall `wall`: onto another item, the two swap
 * places; onto an empty slot, it moves behind the group's last item. Returns all ids, for PUT /api/v1/me/gear/order.
 */
export function dropOnWall(items: GearItem[], id: string, index: number, wall = 0): string[] {
  const ids = items.map((g) => g.id);
  const from = ids.indexOf(id);
  if (from < 0) return ids;
  const group = groupOf(items[from].kind);
  const mates = items.filter((g) => groupOf(g.kind) === group).map((g) => g.id);
  const target = mates[wall * WALL_SIZE[group] + index];
  if (target === id) return ids;
  if (target) {
    const to = ids.indexOf(target);
    [ids[from], ids[to]] = [ids[to], ids[from]];
    return ids;
  }
  const last = mates[mates.length - 1];
  if (last === id) return ids;
  ids.splice(from, 1);
  ids.splice(ids.indexOf(last) + 1, 0, id);
  return ids;
}
