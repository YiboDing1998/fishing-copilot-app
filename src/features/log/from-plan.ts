import { router } from 'expo-router';
import { plansApi } from '@/services/api/plans';
import type { TripLog } from '@/services/api/plan-types';

/**
 * Log one outing of a spot's plan (Echo's after-trip card, the button under its receipt of a reply to that card, the
 * spot page): the water, fish, day, the plan's spot and its rig fill the first answers. `trip.date` is the day of the
 * outing and stays the form's day; without one it is the latest plan's. A conversation that cannot be read opens the
 * form with what `trip` says.
 */
export async function logFromPlan(conversationId: string, trip: Omit<TripLog, 'conversation_id'> = {}): Promise<void> {
  const params: Record<string, string> = { conversation_id: conversationId };
  if (trip.water) params.water = trip.water;
  if (trip.state) params.state = trip.state;
  if (trip.date) params.date = trip.date;
  if (trip.skunk) params.skunk = '1';
  try {
    const { conversation, jobs } = await plansApi.get(conversationId);
    // The plan of that day, else the latest finished one (as the server's catch_plan.plan_for). A conversation can hold
    // plans for several days: the card of last Saturday's trip opened the form on next Saturday, the newest plan's day.
    const plans = conversation.messages.map((m) => jobs[m.job_id ?? '']).filter((j) => j?.status === 'done' && j.state.recommendation);
    const job = plans.filter((j) => (j.state.trip?.date ?? '').slice(0, 10) === trip.date).at(-1) ?? plans.at(-1);
    if (job) {
      const s = job.state;
      const planned = s.trip ?? {};
      // The recommended spot, else the best-ranked one with a place (owner 12/22; the server's state.map_spot).
      const placed = (s.candidates ?? []).filter((c) => c.coordinates).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
      const point = (placed.find((c) => c.id === s.recommendation?.primary_id) ?? placed[0])?.coordinates;
      const parts = (s.setup?.components ?? []).filter((c) => !['rod', 'reel'].includes(c.placement ?? '')).map((c) => `${c.name} ${c.spec ?? ''}`.trim());
      Object.assign(params, {
        water: planned.waterbody || planned.location || trip.water || '',
        species: planned.species ?? '',
        date: trip.date || (planned.date ?? '').slice(0, 10),
        state: planned.state ?? trip.state ?? '',
        // not a rig that may no longer fit the plan: what was really used is the angler's to say
        rig: s.setup?.validity?.status === 'needs_recheck' ? '' : [s.setup?.rig_name, parts.join(', ')].filter(Boolean).join(': ').slice(0, 1500),
        ...(point ? { lat: String(point.latitude), lon: String(point.longitude) } : {}),
      });
    }
  } catch {
    // The form with what the trip says: the angler fills in the rest.
  }
  router.push({ pathname: '/log', params });
}
