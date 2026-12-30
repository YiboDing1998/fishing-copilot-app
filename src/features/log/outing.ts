import type { Conversation, Job, TripLog } from '@/services/api/plan-types';
import type { Post } from '@/services/api/posts';

/** One outing: a water on a day. `job_id` is a plan known to be for it (a followed spot's), whose name for the water counts. */
export type Outing = Omit<TripLog, 'conversation_id'> & { job_id?: string };

const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * The same water by name. What follows a comma or bracket may be left out ("Green River (Duwamish)", "Green Lake,
 * Seattle") but not differ ("Green River, Utah" is not "Green River, Washington"). A name in another language is not
 * recognized: the angler is then offered the form again instead of being told the trip is logged.
 */
export function sameWater(a: string, b: string): boolean {
  const parts = (name: string) => {
    const at = name.search(/[,，(（]/);
    return at < 0 ? [words(name), ''] : [words(name.slice(0, at)), words(name.slice(at))];
  };
  const [nameA, restA] = parts(a);
  const [nameB, restB] = parts(b);
  return !!nameA && nameA === nameB && (!restA || !restB || restA === restB);
}

export const waterOf = (job: Job) => job.state.trip?.waterbody || job.state.trip?.location || '';
export const dayOf = (job: Job) => (job.state.trip?.date ?? '').slice(0, 10);

/**
 * The conversation's finished plans that can be the outing's, the newest one per outing: none when it has no plan for
 * that water, one when it is clear, several when the angler has to say which. A plan's date can move after the trip, so
 * the day only narrows the choice down when a plan still has it.
 */
export function plansOf(conversation: Conversation, jobs: Record<string, Job>, outing: Outing): Job[] {
  const plans = [...new Set(conversation.messages.map((m) => m.job_id ?? ''))]
    .map((id) => jobs[id])
    .filter((j) => j?.status === 'done' && j.state.recommendation);
  const known = plans.find((j) => j.id === outing.job_id);
  const water = (known && waterOf(known)) || outing.water;
  let found = plans;
  if (water) {
    const exact = plans.filter((j) => words(waterOf(j)) === words(water));
    found = exact.length ? exact : plans.filter((j) => sameWater(waterOf(j), water));
  }
  const thatDay = found.filter((j) => dayOf(j) === outing.date);
  if (thatDay.length) found = thatDay;
  if (known && found.includes(known)) return [known];
  const newest = new Map(found.map((j) => [`${words(waterOf(j))}|${outing.date ?? dayOf(j)}`, j]));
  return [...newest.values()];
}

/**
 * The angler's logs of one outing. `sure`: one that is this outing's. `maybe`: logs of that conversation and day that do
 * not say which water they are for (or the outing does not), so only the angler can tell.
 */
export function logsOf(posts: Post[], outing: TripLog): { sure?: Post; maybe: Post[] } {
  const thatDay = posts.filter((p) => p.conversation_id === outing.conversation_id && (!outing.date || p.fished_on === outing.date));
  return {
    sure: outing.date ? thatDay.find((p) => sameWater(p.water ?? '', outing.water ?? '')) : undefined,
    maybe: thatDay.filter((p) => !outing.date || !p.water || !outing.water),
  };
}
