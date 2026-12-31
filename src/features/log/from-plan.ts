import { router } from 'expo-router';
import { dialog } from '@/components/ui/dialog';
import i18n from '@/i18n';
import type { Job } from '@/services/api/plan-types';
import { plansApi } from '@/services/api/plans';
import { dayOf, type Outing, plansOf, waterOf } from './outing';

/** The angler says which outing is meant; nothing happens when the question is closed. */
function askWhich(plans: Job[], date: string | undefined, then: (job: Job) => void) {
  const labels = plans.map((j) => [waterOf(j), date ?? dayOf(j)].filter(Boolean).join(' · '));
  dialog(i18n.t('echo.whichTrip'), undefined, [
    ...plans.map((j, i) => ({
      text: labels.indexOf(labels[i]) === labels.lastIndexOf(labels[i])
        ? labels[i]
        : [labels[i], j.state.trip?.state, j.state.trip?.species, `(${i + 1})`].filter(Boolean).join(' · '),
      onPress: () => then(j),
    })),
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
  if (outing.plan_job_id && (!plans.length || conversation.id !== conversationId)) return dialog(i18n.t('echo.tripUnavailable'));
  const go = (job: Job | null) => {
    if (!job) return then(outing, null);
    const water = waterOf(job) || outing.water;
    if (outing.date && outing.date !== dayOf(job)) return then({ ...outing, water }, null);
    const date = outing.date || dayOf(job);
    then({ ...outing, water, date, state: job.state.trip?.state ?? outing.state, plan_job_id: date && water ? job.id : undefined }, job);
  };
  if (plans.length > 1) askWhich(plans, outing.date, go);
  else go(plans[0] ?? null);
}

function openForm(conversationId: string, outing: Outing, job: Job | null) {
  const params: Record<string, string> = {};
  // Leave an unresolved legacy log without a water unattached. Its page can offer the trips it may belong to.
  if (outing.water) Object.assign(params, { conversation_id: conversationId, water: outing.water });
  if (outing.plan_job_id) Object.assign(params, { conversation_id: conversationId, plan_job_id: outing.plan_job_id });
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
 * water and day, and its plan's fish, spot and rig, fill the first answers. Only an old card with no plan ID may
 * still open an incomplete form when the conversation is unavailable.
 */
export async function logFromPlan(conversationId: string, outing: Outing = {}): Promise<void> {
  try {
    await withOuting(conversationId, outing, (found, job) => openForm(conversationId, found, job));
  } catch (err) {
    if (outing.plan_job_id) return dialog(i18n.t('common.error'), (err as Error).message);
    openForm(conversationId, outing, null);
  }
}

/** Go over one outing with Echo: `then` gets its water and day, as far as they are known. */
export async function lookBackOn(conversationId: string, outing: Outing, then: (outing: Outing) => void): Promise<void> {
  try {
    await withOuting(conversationId, outing, (found) => then(found));
  } catch (err) {
    if (outing.plan_job_id || !outing.water) return dialog(i18n.t('common.error'), (err as Error).message);
    then(outing);
  }
}
