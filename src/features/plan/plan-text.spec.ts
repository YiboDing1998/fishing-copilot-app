import { swapTexts } from './plan-text';

jest.mock('@/services/api/plans', () => ({ plansApi: {} }));

describe('swapTexts', () => {
  // The Chinese app showed whole English sentences in plans carried over from an English request.
  it('replaces translated sentences wherever they are and leaves the rest', () => {
    const state = { recommendation: { why: ['Fish the seam below the bridge.', 'New'] }, rank: 1, note: null };
    expect(swapTexts(state, { 'Fish the seam below the bridge.': '钓桥下的缓急流交界。' })).toEqual({
      recommendation: { why: ['钓桥下的缓急流交界。', 'New'] },
      rank: 1,
      note: null,
    });
  });
});
