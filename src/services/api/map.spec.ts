import { bboxParam } from './map';

describe('bboxParam', () => {
  it('trims a zoomed-out view to what the map service accepts (5° each way)', () => {
    const [w, s, e, n] = bboxParam({ west: -126, south: 44, east: -116, north: 50 }).split(',').map(Number);
    expect(e - w).toBeLessThanOrEqual(5);
    expect(n - s).toBeLessThanOrEqual(5);
    expect((w + e) / 2).toBeCloseTo(-121, 3);
  });
});
