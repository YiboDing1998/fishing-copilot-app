import type { GearItem, GearKind } from '@/services/api/gear';

/** Where gear hangs: rods on the top hooks, reels and line on the pegs, lures in a row, accessories on the shelf. */
export type WallGroup = 'rod' | 'mid' | 'lure' | 'acc';
export type Slot = { group: WallGroup; index: number; x: number; y: number; w: number; h: number };

export const groupOf = (kind: GearKind): WallGroup => (kind === 'reel' || kind === 'line' ? 'mid' : kind);

/** The wall's slots for a wall `w` wide and `height` tall (the mini wall on the Me page has the rods only). */
export function wallSlots(w: number, height: number, mini?: boolean): Slot[] {
  const row = (group: WallGroup, n: number, at: (i: number) => Omit<Slot, 'group' | 'index'>) =>
    Array.from({ length: n }, (_, i) => ({ group, index: i, ...at(i) }));
  const rods = row('rod', 3, (i) => ({ x: w * 0.04, y: 24 + i * 40, w: w * 0.92, h: 26 }));
  if (mini) return rods;
  return [
    ...rods,
    ...row('mid', 4, (i) => ({ x: w * (0.05 + i * 0.235), y: 160, w: w * 0.2, h: 70 })),
    ...row('lure', 5, (i) => ({ x: w * (0.06 + i * 0.13), y: 256, w: w * 0.09, h: 74 })),
    ...row('acc', 4, (i) => ({ x: w * (0.05 + i * 0.235), y: height - 32 - 72, w: w * 0.19, h: 72 })),
  ];
}

/** Each group's first items, in the saved order, fill its slots; the rest are in the list under the wall. */
export function hangOnWall(items: GearItem[], slots: Slot[]): { item: GearItem; slot: Slot }[] {
  const out: { item: GearItem; slot: Slot }[] = [];
  (['rod', 'mid', 'lure', 'acc'] as const).forEach((group) => {
    const free = slots.filter((s) => s.group === group);
    items.filter((g) => groupOf(g.kind) === group).forEach((item, i) => free[i] && out.push({ item, slot: free[i] }));
  });
  return out;
}

/**
 * The gear order after dropping `id` on slot `index` of its group: onto another item, the two swap places; onto an
 * empty slot, it moves behind the group's last item. Returns all ids, for PUT /api/v1/me/gear/order.
 */
export function dropOnWall(items: GearItem[], id: string, index: number): string[] {
  const ids = items.map((g) => g.id);
  const from = ids.indexOf(id);
  if (from < 0) return ids;
  const group = groupOf(items[from].kind);
  const mates = items.filter((g) => groupOf(g.kind) === group).map((g) => g.id);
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
