import type { Candidate } from '@/services/api/plan-types';
import { waterNote } from './water-note';

const river = (flow: number[]): Candidate => ({
  id: 'a',
  name: 'Bar',
  water_type: 'river',
  conditions: { river: { series: { flow: { points: [], week: flow.map((value, i) => ({ time: `2026-12-1${i}T08:00:00Z`, value })) } } } },
});
const hour = (gust_mph: number) => ({ time: '2026-12-20T08:00-08:00', wind_mph: 8, gust_mph });

describe('waterNote', () => {
  // A plan said nothing while the river was rising fast, or while it was too rough for a small boat.
  it('warns when the river is rising fast, also for a bank trip', () => {
    expect(waterNote(river([1000, 1200, 1600]), { method: 'bank' })).toMatchObject({ tone: 'bad', say: 'rising' });
    expect(waterNote(river([1000, 1200, 1600]), { method: 'wade' })).toMatchObject({ tone: 'bad', say: 'risingWade' });
    expect(waterNote(river([1000, 1100, 1050]), {})).toMatchObject({ tone: 'ok', say: 'steady' });
  });
  it('warns when wind or waves are rough for a small boat', () => {
    const spot = (gust: number, wave?: number): Candidate => ({
      id: 'b',
      name: 'Ramp',
      conditions: { weather: { hours: [hour(gust)] }, ...(wave ? { waves: { hours: [{ time: '', wave_ft: wave }] } } : {}) },
    });
    expect(waterNote(spot(28), { method: 'kayak' })).toMatchObject({ tone: 'bad', say: 'boatRough' });
    expect(waterNote(spot(5, 2.5), { method: 'boat' })).toMatchObject({ tone: 'warn', say: 'boatCare' });
    expect(waterNote({ id: 'c', name: 'Ramp' }, { method: 'boat' })).toMatchObject({ say: 'noForecast' });
    expect(waterNote({ id: 'd', name: 'Pier', water_type: 'coast' }, { method: 'bank' })).toBeNull();
  });
});
