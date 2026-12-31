import { plansApi, toJob } from './plans';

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

// Server V1.4: a step it could not finish after its own second try comes back with a retry the user can tap.
describe('a step the server gave up on', () => {
  const send = (data: unknown) => {
    const fetch = jest.fn().mockResolvedValue({ status: 200, ok: true, json: async () => data });
    globalThis.fetch = fetch as unknown as typeof globalThis.fetch;
    return (call = 0) => ({ url: fetch.mock.calls[call][0], body: JSON.parse(fetch.mock.calls[call][1].body) });
  };
  const retry = { stage: 'chat', token: 't1', message: 'I couldn’t finish writing this reply.', label: 'Retry' };

  // The fault: the app showed "Research failed" with nothing to tap, where the web page has a Retry button.
  it('keeps the retry of a failed job, and only one that can be shown and sent', () => {
    expect(toJob({ id: 'j', status: 'failed', state: { retry } }).state.retry).toEqual(retry);
    expect(toJob({ id: 'j', status: 'failed', state: { retry: { message: 'Failed', label: 'Retry' } } }).state.retry).toBeUndefined();
    expect(toJob({ id: 'j', status: 'failed', state: { retry: 'yes' } }).state.retry).toBeUndefined();
    expect(toJob({ id: 'j', status: 'failed', state: {} }).state.retry).toBeUndefined();
  });

  it('a tap on Retry goes to the job that failed, with the token of its retry', async () => {
    const sent = send({ job_id: 'j1', conversation_id: 'c1' });
    await expect(plansApi.retry('j1', 't1')).resolves.toEqual({ job_id: 'j1', conversation_id: 'c1' });
    expect(sent()).toEqual({ url: '/api/jobs/j1/retry', body: { retry_token: 't1' } });
  });

  // The fault: a plan with sentences left untranslated read as fully translated, because the app dropped the server's notice.
  it('a translation with a part missing brings its retry along with what is translated', async () => {
    const problem = { ...retry, stage: 'translate' };
    const sent = send({ texts: { 'Fish early.': '早点钓。' }, retry: problem, error: problem.message });
    await expect(plansApi.translate('p1', 'zh')).resolves.toEqual({ texts: { 'Fish early.': '早点钓。' }, retry: problem });
    expect(sent().body).toEqual({ language: 'zh' }); // opening a plan never sends a token: that would be a retry nobody tapped
  });

  it('the tap on its Retry sends the token, and a translation still being written has no text and no retry yet', async () => {
    const sent = send({ pending: true });
    await expect(plansApi.translate('p1', 'zh', 't1')).resolves.toEqual({ texts: null, retry: undefined });
    expect(sent()).toEqual({ url: '/api/jobs/p1/translate', body: { language: 'zh', retry_token: 't1' } });
  });
});
