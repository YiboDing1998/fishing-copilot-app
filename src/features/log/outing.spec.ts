import { sameWater } from './outing';

it('tells waters of one name apart by what follows it, and accepts a shorter name', () => {
  expect(sameWater('Green Lake, Seattle', 'green lake')).toBe(true);
  expect(sameWater('Green River (Duwamish)', 'Green River, Duwamish')).toBe(true);
  expect(sameWater('Green River, Utah', 'Green River, Washington')).toBe(false);
  expect(sameWater('Little White River', 'White River')).toBe(false);
  expect(sameWater('', '')).toBe(false);
});
