import type { Species } from '@/services/api/collection';
import { buildCatch, type CatchForm } from './catch-form';

const trout = { code: 'rbt', max_length_cm: 100 } as Species;
const now = new Date(2026, 11, 12, 15, 30);
const form = (over: Partial<CatchForm> = {}): CatchForm => ({
  speciesCode: 'rbt',
  day: '2026-12-12',
  lengthIn: '',
  weightLb: '',
  water: '',
  bait: '',
  notes: '',
  released: null,
  ...over,
});

describe('buildCatch', () => {
  it('sends inches and pounds to the server as centimetres and grams', () => {
    const res = buildCatch(form({ lengthIn: '14', weightLb: '1.5' }), trout, now);
    expect(res).toMatchObject({ body: { length_cm: 35.6, weight_g: 680 } });
  });

  it('asks for a species before saving', () => {
    expect(buildCatch(form(), undefined, now)).toEqual({ error: 'logCatch.errSpecies' });
  });

  it('refuses a length that is not a number or too big for the fish', () => {
    expect(buildCatch(form({ lengthIn: 'abc' }), trout, now)).toEqual({ error: 'logCatch.errLength' });
    expect(buildCatch(form({ lengthIn: '60' }), trout, now)).toEqual({ error: 'logCatch.errTooLong' });
  });

  it('refuses a day in the future', () => {
    expect(buildCatch(form({ day: '2026-12-13' }), trout, now)).toEqual({ error: 'logCatch.errDate' });
  });
});
