import { toJob } from './plans';

describe('toJob', () => {
  // Live 12/14: the no-plan card sent {label, request} options and the app rendered the object, which crashes React.
  it('turns plan options into {label, request}, old plain strings included', () => {
    const job = toJob({
      id: 'j',
      status: 'done',
      state: { recommendation: { kind: 'none', options: ['Try tomorrow', { label: 'Lake X', request: 'Trout at Lake X tomorrow' }, null] } },
    });
    expect(job.state.recommendation?.options).toEqual([
      { label: 'Try tomorrow', request: 'Try tomorrow' },
      { label: 'Lake X', request: 'Trout at Lake X tomorrow' },
    ]);
  });
});
