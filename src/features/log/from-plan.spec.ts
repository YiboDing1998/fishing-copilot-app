import { router } from 'expo-router';
import { dialog } from '@/components/ui/dialog';
import '@/i18n';
import { plansApi, toJob } from '@/services/api/plans';
import { logFromPlan, lookBackOn } from './from-plan';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/components/ui/dialog', () => ({ dialog: jest.fn() }));

const plan = (id: string, date: string, species: string, waterbody = 'Green Lake') =>
  toJob({ id, status: 'done', state: { trip: { date, waterbody, species, state: 'Washington' }, recommendation: { primary_id: 'a' } } });
const answer = (job_id: string) => ({ role: 'assistant' as const, content: '', job_id });
const conversation = {
  conversation: { id: 'c1', title: '', messages: [answer('j1'), answer('j2')] },
  jobs: { j1: plan('j1', '2026-12-27', 'Rainbow Trout'), j2: plan('j2', '2027-01-02', 'Yellow Perch') },
};
/** What the angler is offered when several trips fit, and a tap on one. */
const offered = () => (dialog as jest.Mock).mock.calls.at(-1)[2] as { text: string; onPress?: () => void }[];
const twoWaters = { ...conversation, jobs: { j1: plan('j1', '2026-12-27', 'Rainbow Trout'), j2: plan('j2', '2026-12-27', 'Coho Salmon', 'White River') } };
const opened = () => (router.push as jest.Mock).mock.calls.at(-1)[0].params;

describe('the log form of one outing', () => {
  beforeEach(() => jest.clearAllMocks());

  // The fault: a conversation with a plan for Dec 27 and a newer one for Jan 2. The after-trip card of Dec 27 opened the
  // form on Jan 2 with the newer plan's fish, a day that had not come yet.
  it('opens on the day and plan of the trip it was asked for, not the newest plan of the conversation', async () => {
    jest.spyOn(plansApi, 'get').mockResolvedValue(conversation as never);
    await logFromPlan('c1', { date: '2026-12-27' });
    expect(opened()).toMatchObject({ conversation_id: 'c1', date: '2026-12-27', water: 'Green Lake', species: 'Rainbow Trout' });
  });

  it('keeps the day of the trip when no plan of that day is left', async () => {
    jest.spyOn(plansApi, 'get').mockResolvedValue(conversation as never);
    await logFromPlan('c1', { date: '2026-12-20' });
    expect(opened()).toMatchObject({ date: '2026-12-20', water: 'Green Lake' });
  });

  // The fault: plans for two waters on one day. The form took the newest plan of that day and wrote its water over the
  // one Echo had named, so the log was saved for the wrong water.
  it('opens on the water Echo named when that day has plans for two waters', async () => {
    jest.spyOn(plansApi, 'get').mockResolvedValue(twoWaters as never);
    await logFromPlan('c1', { date: '2026-12-27', water: 'Green Lake' });
    expect(opened()).toMatchObject({ water: 'Green Lake', species: 'Rainbow Trout' });
    await logFromPlan('c1', { date: '2026-12-27', water: 'White River' });
    expect(opened()).toMatchObject({ water: 'White River', species: 'Coho Salmon' });
  });

  it("does not fill in another water's fish when no plan is for the water Echo named", async () => {
    jest.spyOn(plansApi, 'get').mockResolvedValue(conversation as never);
    await logFromPlan('c1', { date: '2026-12-27', water: 'White River' });
    expect(opened()).toEqual({ conversation_id: 'c1', date: '2026-12-27', water: 'White River' });
  });

  it('asks which trip when only the day is known and it has two waters, and opens the one chosen', async () => {
    jest.spyOn(plansApi, 'get').mockResolvedValue(twoWaters as never);
    await logFromPlan('c1', { date: '2026-12-27' });
    expect(router.push).not.toHaveBeenCalled();
    expect(offered().map((b) => b.text)).toEqual(['Green Lake · 2026-12-27', 'White River · 2026-12-27', 'Cancel']);
    offered()[0].onPress?.();
    expect(opened()).toMatchObject({ conversation_id: 'c1', date: '2026-12-27', water: 'Green Lake', species: 'Rainbow Trout' });
  });

  it('asks which day when no day is known and one water has two trips', async () => {
    jest.spyOn(plansApi, 'get').mockResolvedValue(conversation as never);
    await logFromPlan('c1', { water: 'Green Lake' });
    expect(offered().map((b) => b.text)).toEqual(['Green Lake · 2026-12-27', 'Green Lake · 2027-01-02', 'Cancel']);
    offered()[1].onPress?.();
    expect(opened()).toMatchObject({ date: '2027-01-02', species: 'Yellow Perch' });
  });

  it('takes the followed plan itself, though the spot is followed under a longer name', async () => {
    jest.spyOn(plansApi, 'get').mockResolvedValue(twoWaters as never);
    await logFromPlan('c1', { date: '2026-12-27', water: 'Green Lake near Seattle', job_id: 'j1' });
    expect(opened()).toMatchObject({ water: 'Green Lake', species: 'Rainbow Trout' });
  });

  // The server ties a log without a water to the newest plan of its day.
  it('does not tie the log to the conversation when the water is not known and cannot be asked', async () => {
    jest.spyOn(plansApi, 'get').mockRejectedValue(new Error('offline'));
    await logFromPlan('c1', { date: '2026-12-27' });
    expect(opened()).toEqual({ date: '2026-12-27' });
  });

  it('goes over the trip of the card, and asks which one when the card cannot tell', async () => {
    jest.spyOn(plansApi, 'get').mockResolvedValue(twoWaters as never);
    const then = jest.fn();
    await lookBackOn('c1', { date: '2026-12-27', water: 'Green Lake' }, then);
    expect(then).toHaveBeenLastCalledWith(expect.objectContaining({ water: 'Green Lake', date: '2026-12-27' }));
    await lookBackOn('c1', { date: '2026-12-27' }, then);
    expect(then).toHaveBeenCalledTimes(1);
    offered()[1].onPress?.();
    expect(then).toHaveBeenLastCalledWith(expect.objectContaining({ water: 'White River', date: '2026-12-27' }));
  });

  it('keeps the trip Echo named and the no-catch choice when the conversation cannot be read', async () => {
    jest.spyOn(plansApi, 'get').mockRejectedValue(new Error('offline'));
    await logFromPlan('c1', { date: '2026-12-27', water: 'Green Lake', state: 'Washington', skunk: true });
    expect(opened()).toEqual({ conversation_id: 'c1', date: '2026-12-27', water: 'Green Lake', state: 'Washington', skunk: '1' });
  });
});
