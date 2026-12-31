import { logsOf, sameWater } from './outing';

it('tells waters of one name apart by what follows it, and accepts a shorter name', () => {
  expect(sameWater('Green Lake, Seattle', 'green lake')).toBe(true);
  expect(sameWater('Green River (Duwamish)', 'Green River, Duwamish')).toBe(true);
  expect(sameWater('Green River, Utah', 'Green River, Washington')).toBe(false);
  expect(sameWater('Little White River', 'White River')).toBe(false);
  expect(sameWater('', '')).toBe(false);
});

it('ties the logged badge to the plan, preserving an exact link across different names and excluding another account thread', () => {
  const trip = { conversation_id: 'c1', plan_job_id: 'j1', date: '2026-12-27', water: 'Cove Lake' };
  const post = { id: 'p1', conversation_id: 'c1', plan_job_id: 'j1', fished_on: trip.date, water: '另一种语言' };
  const other = { ...post, id: 'p2', water: trip.water, plan_job_id: 'j2' };
  const legacy = { ...other, id: 'p3', plan_job_id: '' };
  const unrelated = [{ ...post, conversation_id: 'c2' }, other, { ...post, fished_on: '2026-12-28' }];
  expect(logsOf(unrelated as never, trip)).toEqual({ sure: undefined, maybe: [] });
  expect(logsOf([legacy, ...unrelated, post] as never, trip)).toEqual({ sure: post, maybe: [legacy] });
});
