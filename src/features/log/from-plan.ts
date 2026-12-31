import { router } from 'expo-router';
import { plansApi } from '@/services/api/plans';
import { arrangeConversation } from '../plan/arrange';

/**
 * Log a catch from a spot's plan (Echo's after-trip card, the spot page): the water, fish, day, the plan's spot and
 * its rig fill the first answers. A conversation that cannot be read opens an empty form.
 */
export async function logFromPlan(conversationId: string): Promise<void> {
  const params: Record<string, string> = { conversation_id: conversationId };
  try {
    const { conversation, jobs } = await plansApi.get(conversationId);
    // The newest finished plan, as on the spot page. `jobs` is keyed by id in no order; the messages give the order.
    const { latest, older } = arrangeConversation(conversation.messages, jobs);
    const job = [latest, ...older].find((j) => j?.status === 'done' && j.state.recommendation);
    if (job) {
      const s = job.state;
      const trip = s.trip ?? {};
      const point = s.candidates?.find((c) => c.id === s.recommendation?.primary_id)?.coordinates;
      const parts = (s.setup?.components ?? []).filter((c) => !['rod', 'reel'].includes(c.placement ?? '')).map((c) => `${c.name} ${c.spec ?? ''}`.trim());
      Object.assign(params, {
        water: trip.waterbody || trip.location || '',
        species: trip.species ?? '',
        date: (trip.date ?? '').slice(0, 10),
        state: trip.state ?? '',
        rig: [s.setup?.rig_name, parts.join(', ')].filter(Boolean).join(': ').slice(0, 600),
        ...(point ? { lat: String(point.latitude), lon: String(point.longitude) } : {}),
      });
    }
  } catch {
    // An empty form: the angler fills it in.
  }
  router.push({ pathname: '/log', params });
}
