import { groupOf, WALL_SIZE, type GearItem, type WallGroup } from '@/services/api/gear';

export type Slot = { group: WallGroup; index: number; x: number; y: number; w: number; h: number };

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

/** What hangs on wall `wall`: each row's items of that wall, in the saved order. */
export function hangOnWall(items: GearItem[], slots: Slot[], wall = 0): { item: GearItem; slot: Slot }[] {
  const out: { item: GearItem; slot: Slot }[] = [];
  (['rod', 'mid', 'lure', 'acc'] as const).forEach((group) => {
    const free = slots.filter((s) => s.group === group);
    items.filter((g) => g.wall === wall && groupOf(g.kind) === group).forEach((item, i) => free[i] && out.push({ item, slot: free[i] }));
  });
  return out;
}

/**
 * The gear order after dropping `id` on slot `index` of its row on wall `wall`, the wall it hangs on: onto another
 * item, the two swap places; onto an empty slot, it moves behind the row's last item there. Returns all ids, for PUT /api/v1/me/gear/order.
 */
export function dropOnWall(items: GearItem[], id: string, index: number, wall = 0): string[] {
  const ids = items.map((g) => g.id);
  const from = ids.indexOf(id);
  if (from < 0) return ids;
  const group = groupOf(items[from].kind);
  const mates = items.filter((g) => g.wall === wall && groupOf(g.kind) === group).map((g) => g.id);
  const target = mates[index];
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
