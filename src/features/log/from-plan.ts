import { router } from 'expo-router';
import { plansApi } from '@/services/api/plans';

/**
 * Log a catch from a spot's plan (Echo's after-trip card, the spot page): the water, fish, day, the plan's spot and
 * its rig fill the first answers. A conversation that cannot be read opens an empty form.
 */
export async function logFromPlan(conversationId: string): Promise<void> {
  const params: Record<string, string> = { conversation_id: conversationId };
  try {
    const { conversation, jobs } = await plansApi.get(conversationId);
    // The latest finished plan: with an earlier one's date the catch would not count as logged for the trip, and Echo
    // would ask for it again (server trip_cycle.recorded).
    const job = conversation.messages
      .map((m) => jobs[m.job_id ?? ''])
      .filter((j) => j?.status === 'done' && j.state.recommendation)
      .at(-1);
    if (job) {
      const s = job.state;
      const trip = s.trip ?? {};
      // The recommended spot, else the best-ranked one with a place (owner 12/22; the server's state.map_spot).
      const placed = (s.candidates ?? []).filter((c) => c.coordinates).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
      const point = (placed.find((c) => c.id === s.recommendation?.primary_id) ?? placed[0])?.coordinates;
      const parts = (s.setup?.components ?? []).filter((c) => !['rod', 'reel'].includes(c.placement ?? '')).map((c) => `${c.name} ${c.spec ?? ''}`.trim());
      Object.assign(params, {
        water: trip.waterbody || trip.location || '',
        species: trip.species ?? '',
        date: (trip.date ?? '').slice(0, 10),
        state: trip.state ?? '',
        // not a rig that may no longer fit the plan: what was really used is the angler's to say
        rig: s.setup?.validity?.status === 'needs_recheck' ? '' : [s.setup?.rig_name, parts.join(', ')].filter(Boolean).join(': ').slice(0, 1500),
        ...(point ? { lat: String(point.latitude), lon: String(point.longitude) } : {}),
      });
    }
  } catch {
    // An empty form: the angler fills it in.
  }
  router.push({ pathname: '/log', params });
}
