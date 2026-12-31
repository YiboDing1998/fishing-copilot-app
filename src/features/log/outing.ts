import type { Conversation, Job, TripLog } from '@/services/api/plan-types';
import type { Post } from '@/services/api/posts';

/** plan_job_id identifies the actual trip. A follow's current job_id is only a hint for old cards. */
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
 * A bound trip never falls through to a different plan. Older cards may have only a water or day. Ask when
 * several plans fit, even on the same water and day. If a date has moved, only the water can still be used.
 */
export function plansOf(conversation: Conversation, jobs: Record<string, Job>, outing: Outing): Job[] {
  const plans = [...new Set(conversation.messages.map((m) => m.job_id ?? ''))]
    .map((id) => jobs[id])
    .filter((j) => j?.status === 'done' && (j.state.recommendation || j.state.candidates?.length));
  if (outing.plan_job_id) {
    return plans.filter((j) =>
      j.id === outing.plan_job_id && dayOf(j) && waterOf(j) &&
      (!outing.date || dayOf(j) === outing.date) && (!outing.water || words(waterOf(j)) === words(outing.water)),
    );
  }
  const known = plans.find((j) => j.id === outing.job_id && (!outing.date || dayOf(j) === outing.date));
  const water = (known && waterOf(known)) || outing.water;
  let found = plans;
  if (water) {
    const exact = plans.filter((j) => words(waterOf(j)) === words(water));
    found = exact.length ? exact : plans.filter((j) => sameWater(waterOf(j), water));
  }
  const thatDay = found.filter((j) => dayOf(j) === outing.date);
  if (thatDay.length) found = thatDay;
  if (known && found.includes(known)) return [known];
  if (outing.date && !thatDay.length) return [...new Map(found.map((j) => [words(waterOf(j)), j])).values()];
  return found;
}

/**
 * The angler's logs of one outing. `sure`: one that is this outing's. `maybe`: logs of that conversation and day that do
 * not say which water they are for (or the outing does not), so only the angler can tell.
 */
export function logsOf(posts: Post[], outing: TripLog): { sure?: Post; maybe: Post[] } {
  const thatDay = posts.filter((p) => p.conversation_id === outing.conversation_id && (!outing.date || p.fished_on === outing.date));
  if (outing.plan_job_id) {
    return {
      sure: thatDay.find((p) => p.plan_job_id === outing.plan_job_id),
      // Logs saved before the server exposed IDs may still belong to this trip. Only the angler can say.
      maybe: thatDay.filter((p) => !p.plan_job_id && (!p.water || !outing.water || sameWater(p.water, outing.water))),
    };
  }
  const named = thatDay.filter((p) => sameWater(p.water ?? '', outing.water ?? ''));
  const sure = outing.date && named.length === 1 ? named[0] : undefined;
  return { sure, maybe: thatDay.filter((p) => !p.water || !outing.water || (!sure && named.includes(p))) };
}
