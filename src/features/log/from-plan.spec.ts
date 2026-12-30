import { router } from 'expo-router';
import { plansApi, toJob } from '@/services/api/plans';
import { logFromPlan } from './from-plan';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const plan = (id: string, date: string, species: string) =>
  toJob({ id, status: 'done', state: { trip: { date, waterbody: 'Green Lake', species, state: 'Washington' }, recommendation: { primary_id: 'a' } } });
const answer = (job_id: string) => ({ role: 'assistant' as const, content: '', job_id });
const conversation = {
  conversation: { id: 'c1', title: '', messages: [answer('j1'), answer('j2')] },
  jobs: { j1: plan('j1', '2026-12-27', 'Rainbow Trout'), j2: plan('j2', '2027-01-02', 'Yellow Perch') },
};
const opened = () => (router.push as jest.Mock).mock.calls.at(-1)[0].params;

describe('the log form of one outing', () => {
  beforeEach(() => jest.clearAllMocks());

  // The fault: a conversation with a plan for Dec 27 and a newer one for Jan 2. The after-trip card of Dec 27 opened the
  // form on Jan 2 with the newer plan's fish, a day that had not come yet.
  it('opens on the day and plan of the trip it was asked for, not the newest plan of the conversation', async () => {
    jest.spyOn(plansApi, 'get').mockResolvedValue(conversation as never);
    await logFromPlan('c1', { date: '2026-12-27' });
    expect(opened()).toMatchObject({ conversation_id: 'c1', date: '2026-12-27', water: 'Green Lake', species: 'Rainbow Trout' });
    await logFromPlan('c1');
    expect(opened()).toMatchObject({ date: '2027-01-02', species: 'Yellow Perch' });
  });

  it('keeps the day of the trip when no plan of that day is left', async () => {
    jest.spyOn(plansApi, 'get').mockResolvedValue(conversation as never);
    await logFromPlan('c1', { date: '2026-12-20' });
    expect(opened()).toMatchObject({ date: '2026-12-20', water: 'Green Lake' });
  });

  it('keeps the trip Echo named and the no-catch choice when the conversation cannot be read', async () => {
    jest.spyOn(plansApi, 'get').mockRejectedValue(new Error('offline'));
    await logFromPlan('c1', { date: '2026-12-27', water: 'Green Lake', state: 'Washington', skunk: true });
    expect(opened()).toEqual({ conversation_id: 'c1', date: '2026-12-27', water: 'Green Lake', state: 'Washington', skunk: '1' });
  });
});
