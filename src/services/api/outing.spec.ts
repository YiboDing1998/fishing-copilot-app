import { echoApi } from './echo';
import { catchRecordsApi } from './catch-records';
import { plansApi, toJob } from './plans';
import { postsApi, type NewCatch, type PostDraft } from './posts';

const send = (data: unknown, status = 200) => {
  const fetch = jest.fn().mockResolvedValue({ status, ok: status === 200, json: async () => data });
  globalThis.fetch = fetch as unknown as typeof globalThis.fetch;
  return () => ({ url: fetch.mock.calls[0][0], body: JSON.parse(fetch.mock.calls[0][1].body) });
};

const selected = { conversation_id: 'chat', plan_job_id: 'first' };

it('binds and unties only the selected catch plan, omitting a missing legacy ID', async () => {
  const attached = send({ record: { trips: [] } });
  await catchRecordsApi.setTrip('p1', 'chat', 'first');
  expect(attached()).toEqual({ url: '/api/v1/me/catch-records/p1/trip', body: selected });
  const detached = send({ record: { trips: [] } });
  await catchRecordsApi.setTrip('p1', null, 'first');
  expect(detached().body).toEqual({ conversation_id: null, plan_job_id: 'first' });
  const legacy = send({ record: { trips: [] } });
  await catchRecordsApi.setTrip('p1', null, '');
  expect(legacy().body).toEqual({ conversation_id: null });
});

it('sends the exact plan with a look-back and keeps regular research unbound', async () => {
  const sent = send({ conversation_id: 'chat', job_id: 'next' });
  await plansApi.start({ message: 'Go over the trip', language: 'en', conversationId: 'chat', planJobId: 'first' });
  expect(sent()).toMatchObject({ url: '/api/research', body: selected });
  const unbound = send({ conversation_id: 'chat', job_id: 'next' });
  await plansApi.start({ message: 'What should I bring?', language: 'en', conversationId: 'chat' });
  expect(unbound().body).not.toHaveProperty('plan_job_id');
  expect(unbound().body).not.toHaveProperty('context_plan_job_id');
  const followup = send({ conversation_id: 'chat', job_id: 'later' });
  await plansApi.start({ message: 'What about the rig?', language: 'en', conversationId: 'chat', contextPlanJobId: 'first' });
  expect(followup().body).toMatchObject({ conversation_id: 'chat', context_plan_job_id: 'first' });
  expect(followup().body).not.toHaveProperty('plan_job_id');
});

it('does not let an incomplete choice turn into a cancellation', () => {
  const trip = { ...selected, reminder_id: 'r1', water: 'Cove Lake', date: '2026-12-27' };
  expect(toJob({ state: { trip_choices: [null, { ...trip, reminder_id: undefined }, trip] } }).state.trip_choices).toEqual([trip]);
});

it.each(['r2', null])('sends only the displayed answer, the selection %s and the language', async (id) => {
  const sent = send({ ok: true });
  await echoApi.chooseTrip('answer', id, 'en');
  expect(sent()).toEqual({ url: '/api/echo/trip-response', body: { answer_id: 'answer', reminder_id: id, language: 'en' } });
});

it('surfaces stale selections and refuses an unconfirmed action link', async () => {
  send({ error: 'Expired' }, 409);
  await expect(echoApi.chooseTrip('old', 'r1', 'zh')).rejects.toMatchObject({ status: 409 });
  send({ ok: false, link: '/#/c/wrong' });
  await expect(echoApi.approve('gone', 'en')).rejects.toThrow('Could not confirm');
});

it('sends the exact trip and zero count, and requires the server to confirm the same trip', async () => {
  const draft = { ...selected, fished_on: '2026-12-27', client_id: 'draft', skunk: true } as NewCatch;
  const item = { ...selected, fished_on: draft.fished_on, id: 'post', count: 0 };
  const sent = send({ item });
  await expect(postsApi.create(draft)).resolves.toMatchObject(item);
  expect(sent()).toMatchObject({ url: '/api/posts', body: { ...draft, count: 0 } });
  send({ item: { ...item, plan_job_id: 'second' } });
  await expect(postsApi.create(draft)).rejects.toThrow('Could not verify');
  send({});
  await expect(postsApi.create(draft)).rejects.toThrow('Could not verify');
});

// The fault: the server saves an edited log and drops its plan when the corrected day or place no longer fits it, and the
// app read that answer as "Could not verify the saved trip" although the log was saved.
it('takes an edited log that comes back without its plan as saved, and no other plan or day as confirmed', async () => {
  const draft = { ...selected, fished_on: '2027-01-04', skunk: false, count: 1 } as PostDraft & { count: number };
  const kept = { ...selected, fished_on: draft.fished_on, id: 'post', count: 1 };
  const sent = send({ item: kept });
  await expect(postsApi.update('post', draft)).resolves.toMatchObject(kept);
  expect(sent()).toMatchObject({ url: '/api/posts/post', body: draft });
  send({ item: { ...kept, plan_job_id: '', conversation_id: '' } });
  await expect(postsApi.update('post', draft)).resolves.toMatchObject({ id: 'post', fished_on: '2027-01-04', plan_job_id: '' });
  send({ item: { ...kept, plan_job_id: 'second' } });
  await expect(postsApi.update('post', draft)).rejects.toThrow('Could not verify');
  send({ item: { ...kept, plan_job_id: '', conversation_id: '', fished_on: '2027-01-02' } });
  await expect(postsApi.update('post', draft)).rejects.toThrow('Could not verify');
  // a new log is confirmed only as the plan's, as before
  send({ item: { ...kept, plan_job_id: '', conversation_id: '' } });
  await expect(postsApi.create({ ...draft, client_id: 'draft' } as unknown as NewCatch)).rejects.toThrow('Could not verify');
});
