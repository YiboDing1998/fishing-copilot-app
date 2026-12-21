import { GEAR_KINDS } from '@/services/api/gear';
import { gearArtParts } from './components/GearArt';
import { GEAR_ART } from './data/art.generated';
import { GARAGE, type Quad } from './data/scenes';
import { inQuad, quadMap } from './quad';

// the left wall of the garage as the doorway camera sees it: near edge tall, far edge short
const LEFT: Quad = [
  [176, 116],
  [294, 189],
  [324, 418],
  [255, 515],
];

describe('gear drawn onto a wall seen at an angle', () => {
  it('puts the wall’s corners on the corners in the picture, so gear does not hang beside its pegboard', () => {
    const onto = quadMap(512, 430, LEFT);
    [
      [0, 0],
      [512, 0],
      [512, 430],
      [0, 430],
    ].forEach(([x, y], i) => {
      const [px, py] = onto(x, y);
      expect(px).toBeCloseTo(LEFT[i][0], 6);
      expect(py).toBeCloseTo(LEFT[i][1], 6);
    });
  });

  it('keeps everything on the wall inside it, with the far half drawn smaller than the near half', () => {
    const onto = quadMap(512, 430, LEFT);
    for (let x = 8; x < 512; x += 62) for (let y = 8; y < 430; y += 46) expect(inQuad(LEFT, ...onto(x, y))).toBe(true);
    // the middle of the wall is past the middle of the picture's patch, towards the far (short) edge
    expect(onto(256, 215)[0]).toBeGreaterThan((176 + 294 + 324 + 255) / 4);
  });

  it('can take apart every gear drawing: one with a size it cannot read would vanish from the wall', () => {
    GEAR_KINDS.forEach((kind) => {
      const arts = Array.from({ length: 200 }, (_x, k) => gearArtParts(kind, `g${k}`));
      // 200 ids reach every drawing of the kind
      expect(new Set(arts.map((a) => a.body)).size).toBe(GEAR_ART[kind].length);
      arts.forEach((art) => {
        expect(art.w).toBeGreaterThan(0);
        expect(art.h).toBeGreaterThan(0);
        expect(art.body).toMatch(/^<(?!svg)/);
      });
    });
  });
});

describe('a tap in a slanted wall’s box', () => {
  it('counts as the wall only on the wall: the floor in the box’s corner belongs to the boat bay', () => {
    const left = GARAGE.walls[2];
    const xs = left.map((p) => p[0]);
    const ys = left.map((p) => p[1]);
    const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    expect(inQuad(left, mid[0], mid[1])).toBe(true);
    expect(inQuad(left, Math.max(...xs) - 0.002, Math.max(...ys) - 0.002)).toBe(false);
  });
});
