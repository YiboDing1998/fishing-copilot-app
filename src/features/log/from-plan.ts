import { router } from 'expo-router';
import { dialog } from '@/components/ui/dialog';
import i18n from '@/i18n';
import type { Job } from '@/services/api/plan-types';
import { plansApi } from '@/services/api/plans';
import { dayOf, type Outing, plansOf, waterOf } from './outing';

/** The angler says which outing is meant; nothing happens when the question is closed. */
function askWhich(plans: Job[], date: string | undefined, then: (job: Job) => void) {
  dialog(i18n.t('echo.whichTrip'), undefined, [
    ...plans.map((j) => ({ text: [waterOf(j), date ?? dayOf(j)].filter(Boolean).join(' · '), onPress: () => then(j) })),
    { text: i18n.t('common.cancel'), style: 'cancel' as const },
  ]);
}

/**
 * Settle which outing of a conversation is meant, then go on with its water, its day and its plan (null when no plan is
 * for that water). What the caller knows stays as it is; the angler is asked only when several outings fit.
 */
async function withOuting(conversationId: string, outing: Outing, then: (outing: Outing, job: Job | null) => void): Promise<void> {
  const { conversation, jobs } = await plansApi.get(conversationId);
  const plans = plansOf(conversation, jobs, outing);
  const go = (job: Job | null) =>
    then(job ? { ...outing, water: (!outing.job_id && outing.water) || waterOf(job), date: outing.date || dayOf(job), state: job.state.trip?.state ?? outing.state } : outing, job);
  if (plans.length > 1) askWhich(plans, outing.date, go);
  else go(plans[0] ?? null);
}

function openForm(conversationId: string, outing: Outing, job: Job | null) {
  const params: Record<string, string> = {};
  // Without its water the server would tie the log to the conversation's newest plan of that day, which may be another
  // trip's: the log is then saved on its own, and its page offers the trips it may belong to.
  if (outing.water) Object.assign(params, { conversation_id: conversationId, water: outing.water });
  if (outing.state) params.state = outing.state;
  if (outing.date) params.date = outing.date;
  if (outing.skunk) params.skunk = '1';
  if (job) {
    const s = job.state;
    // The recommended spot, else the best-ranked one with a place (owner 12/22; the server's state.map_spot).
    const placed = (s.candidates ?? []).filter((c) => c.coordinates).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
    const point = (placed.find((c) => c.id === s.recommendation?.primary_id) ?? placed[0])?.coordinates;
    const parts = (s.setup?.components ?? []).filter((c) => !['rod', 'reel'].includes(c.placement ?? '')).map((c) => `${c.name} ${c.spec ?? ''}`.trim());
    Object.assign(params, {
      species: s.trip?.species ?? '',
      // not a rig that may no longer fit the plan: what was really used is the angler's to say
      rig: s.setup?.validity?.status === 'needs_recheck' ? '' : [s.setup?.rig_name, parts.join(', ')].filter(Boolean).join(': ').slice(0, 1500),
      ...(point ? { lat: String(point.latitude), lon: String(point.longitude) } : {}),
    });
  }
  router.push({ pathname: '/log', params });
}

/**
 * Log one outing of a conversation (Echo's after-trip card, the button under its receipt of a reply to that card): its
 * water and day, and its plan's fish, spot and rig, fill the first answers. Never those of another water. A conversation
 * that cannot be read, or has no plan for that water, opens the form with what `outing` says.
 */
export async function logFromPlan(conversationId: string, outing: Outing = {}): Promise<void> {
  try {
    await withOuting(conversationId, outing, (found, job) => openForm(conversationId, found, job));
  } catch {
    openForm(conversationId, outing, null);
  }
}

/** Go over one outing with Echo: `then` gets its water and day, as far as they are known. */
export async function lookBackOn(conversationId: string, outing: Outing, then: (outing: Outing) => void): Promise<void> {
  try {
    await withOuting(conversationId, outing, (found) => then(found));
  } catch {
    then(outing);
  }
}
