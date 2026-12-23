import type { GearItem, GearKind } from '@/services/api/gear';
import { dropOnWall, hangOnWall, wallSlots } from './wall-order';

const gear = (id: string, kind: GearKind, wall: number | null = 0): GearItem => ({ id, kind, name: id, brand: null, model: null, spec: null, tier: 'new', wall, created_at: 0 });
const items = [gear('rod1', 'rod'), gear('reel1', 'reel'), gear('rod2', 'rod'), gear('line1', 'line'), gear('lure1', 'lure')];

describe('dragging gear on the wall', () => {
  it('swaps two rods and leaves everything else where it was', () => {
    expect(dropOnWall(items, 'rod1', 1)).toEqual(['rod2', 'reel1', 'rod1', 'line1', 'lure1']);
  });

  it('lets a reel and a line trade pegs, and moves gear dropped on an empty peg behind the others', () => {
    expect(dropOnWall(items, 'reel1', 1)).toEqual(['rod1', 'line1', 'rod2', 'reel1', 'lure1']);
    expect(dropOnWall(items, 'reel1', 3)).toEqual(['rod1', 'rod2', 'line1', 'reel1', 'lure1']);
    expect(dropOnWall(items, 'lure1', 4)).toEqual(items.map((g) => g.id));
  });

  it('hangs each kind in its saved order in its own row', () => {
    const hung = hangOnWall(items, wallSlots(300, 430));
    expect(hung.map((h) => `${h.item.id}@${h.slot.group}${h.slot.index}`)).toEqual(['rod1@rod0', 'rod2@rod1', 'reel1@mid0', 'line1@mid1', 'lure1@lure0']);
  });

  it('hangs gear on the wall it was put on, not on the first wall with room, and a swap there moves only that wall', () => {
    const rods = [gear('a', 'rod'), gear('e', 'rod', 3), gear('b', 'rod'), gear('f', 'rod', 3), gear('listOnly', 'rod', null)];
    const slots = wallSlots(300, 430);
    expect(hangOnWall(rods, slots, 0).map((h) => `${h.item.id}@${h.slot.index}`)).toEqual(['a@0', 'b@1']);
    expect(hangOnWall(rods, slots, 1)).toEqual([]);
    expect(hangOnWall(rods, slots, 3).map((h) => `${h.item.id}@${h.slot.index}`)).toEqual(['e@0', 'f@1']);
    expect(dropOnWall(rods, 'e', 1, 3)).toEqual(['a', 'f', 'b', 'e', 'listOnly']);
    expect(dropOnWall(rods, 'e', 2, 3)).toEqual(['a', 'b', 'f', 'e', 'listOnly']);
  });
});
