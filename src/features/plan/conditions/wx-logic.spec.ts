import { layout, moonDay, pressureTrend, seriesTrend, solunar, tideAt } from './wx-logic';

const h = (time: string, pressure_hpa: number) => ({ time, pressure_hpa });

describe('conditions logic', () => {
  it('reads a fast pressure drop over three hours and a steady day', () => {
    const falling = [
      h('2026-12-12T06:00:00-08:00', 1020),
      h('2026-12-12T07:00:00-08:00', 1018),
      h('2026-12-12T08:00:00-08:00', 1016.5),
      h('2026-12-12T09:00:00-08:00', 1015),
    ];
    expect(pressureTrend(falling, Date.parse('2026-12-12T09:00:00-08:00'))).toEqual({ change: -5, direction: 'falling', size: 'fast' });
    const flat = [h('2026-12-12T06:00:00-08:00', 1015), h('2026-12-12T09:00:00-08:00', 1015.4)];
    expect(pressureTrend(flat, Date.parse('2026-12-12T09:00:00-08:00'))?.direction).toBe('steady');
  });

  it('compares a gauge with a day earlier and calls ±5% steady', () => {
    const pts = (a: number, b: number) => [
      { time: '2026-12-11T08:00:00Z', value: a },
      { time: '2026-12-12T08:00:00Z', value: b },
    ];
    expect(seriesTrend(pts(2000, 2600))).toEqual({ pct: 30, hours: 24, direction: 'rising' });
    expect(seriesTrend(pts(2000, 2040))?.direction).toBe('steady');
  });

  it('puts the tide halfway between a low and a high at their midpoint', () => {
    const ev = [
      { time: '2026-12-12T06:00:00Z', height_ft: 0 },
      { time: '2026-12-12T12:00:00Z', height_ft: 10 },
    ];
    const mid = tideAt(ev, Date.parse('2026-12-12T09:00:00Z'));
    expect(mid?.height).toBeCloseTo(5);
    expect(mid?.rising).toBe(true);
    expect(tideAt(ev, Date.parse('2026-12-12T13:00:00Z'))).toBeNull();
  });

  it('finds a moonrise or moonset in a Seattle day and gives four solunar periods at most', () => {
    const m = moonDay('2026-12-12', '-08:00', 47.6, -122.3);
    expect(m).not.toBeNull();
    expect(m?.rise !== null || m?.set !== null).toBe(true);
    expect(solunar(m).length).toBeLessThanOrEqual(4);
    expect(moonDay('2026-12-12', '-08:00')).toBeNull();
  });

  it('leads a coast with tide and waves and opens the chart on wind', () => {
    expect(layout('coast')).toEqual({ kind: 'coast', cards: ['hero', 'tide', 'waves', 'hourly', 'trend', 'sky'], firstChart: 'wind' });
    expect(layout('pond').kind).toBe('unknown');
  });
});
