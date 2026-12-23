import { gearApi } from './gear';

const item = (id: string, kind: string, spec: string | null = null) => ({ id, kind, name: id, brand: null, model: null, spec, tier: 'new', created_at: 1 });

describe('the garage list', () => {
  it('keeps boats off the gear walls and parks them by their type', async () => {
    const items = [item('b1', 'boat', 'bass'), item('rod1', 'rod', '7ft ML'), item('b2', 'boat', 'hovercraft'), item('b3', 'boat')];
    const body = { items, wall: { count: 4, level: 1, next_level_at: 8 } };
    globalThis.fetch = jest.fn().mockResolvedValue({ status: 200, ok: true, json: () => Promise.resolve(body) }) as unknown as typeof fetch;
    const got = await gearApi.list();
    expect(got.items.map((g) => g.id)).toEqual(['rod1']);
    expect(got.boats.map((b) => `${b.id}:${b.type}`)).toEqual(['b1:bass', 'b2:rowboat', 'b3:rowboat']);
    expect(got.wall.count).toBe(4);
  });

  it('keeps the wall the server saved for each item, and fills the walls in order for a server that saves none', async () => {
    const answer = (items: object[]) => {
      globalThis.fetch = jest.fn().mockResolvedValue({ status: 200, ok: true, json: () => Promise.resolve({ items }) }) as unknown as typeof fetch;
      return gearApi.list();
    };
    const saved = await answer([{ ...item('r1', 'rod'), wall: 3 }, { ...item('r2', 'rod'), wall: null }, { ...item('b1', 'boat', 'jon'), wall: null }]);
    expect(saved.items.map((g) => `${g.id}:${g.wall}`)).toEqual(['r1:3', 'r2:null']);
    const rods = Array.from({ length: 18 }, (_, n) => item(`r${n}`, 'rod'));
    const old = await answer([item('b1', 'boat', 'jon'), ...rods, item('reel', 'reel'), item('line', 'line')]);
    expect(old.items.slice(0, 18).map((g) => g.wall)).toEqual([0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, null, null]);
    expect(old.items.slice(18).map((g) => g.wall)).toEqual([0, 0]);
  });

  it('gives a boat without a name of its own the name the server requires', async () => {
    const fetched = jest.fn().mockResolvedValue({ status: 200, ok: true, json: () => Promise.resolve({ id: 'b1' }) });
    globalThis.fetch = fetched as unknown as typeof fetch;
    await gearApi.addBoat({ type: 'bass', brand: 'Ranger', model: 'Z520R' });
    await gearApi.addBoat({ type: 'canoe', brand: null, model: null });
    const sent = fetched.mock.calls.map(([, init]) => JSON.parse(init.body));
    expect(sent[0]).toEqual({ kind: 'boat', name: 'Ranger Z520R', brand: 'Ranger', model: 'Z520R', spec: 'bass' });
    expect(sent[1]).toEqual({ kind: 'boat', name: 'canoe', brand: null, model: null, spec: 'canoe' });
  });
});
