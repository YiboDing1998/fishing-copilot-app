import type { Candidate, JobState } from '@/services/api/plan-types';
import { Skin } from '@/theme/skin';

type Tone = 'go' | 'ok' | 'warn' | 'bad' | 'muted';

/** Spot status → i18n key and tone (same meanings as the web dashboard). */
export const STATUS: Record<string, { key: string; tone: Tone }> = {
  discovered: { key: 'status.discovered', tone: 'muted' },
  checking_regulations: { key: 'status.checking', tone: 'muted' },
  legal_open: { key: 'status.legalOpen', tone: 'ok' },
  closed: { key: 'status.closed', tone: 'bad' },
  place_closed: { key: 'status.placeClosed', tone: 'bad' },
  unresolved: { key: 'status.unresolved', tone: 'warn' },
  conditions_ok: { key: 'status.conditionsOk', tone: 'ok' },
  conditions_risk: { key: 'status.conditionsRisk', tone: 'bad' },
  infeasible: { key: 'status.infeasible', tone: 'bad' },
  not_checked: { key: 'status.notChecked', tone: 'muted' },
  recommended: { key: 'status.recommended', tone: 'go' },
};

/** A spot's status for its badge: a place that is shut itself says so, not that the fish may not be caught. */
export const statusOf = (c: Candidate) => (c.status === 'closed' && c.regulation?.place_closed ? 'place_closed' : c.status);

/**
 * A health agency's warning not to eat the catch. The server puts it first among a spot's cautions (owner 2026-12-27: with
 * the weather and water, never with the rules); it shows in red like a hazard, the other cautions in yellow.
 */
export const isEatWarning = (caution: string) => /^(不要吃|Do not eat)/.test(caution);

/** Research steps in the order the server runs them. */
export const STAGES = ['intake', 'discovery', 'rank', 'regulation', 'conditions', 'setup', 'recommend'] as const;

export type Answer = 'go' | 'unsure' | 'no' | 'none';

/**
 * The answer on top of a plan and on its card in Echo: the words and which color. Lime only when a spot is confirmed
 * open for the day; closed or dangerous, and not confirmed, each say so in their own words and color.
 */
export function answerOf(state: JobState): { key: string; answer: Answer } {
  const rec = state.recommendation ?? {};
  const spot = state.candidates?.find((c) => c.id === rec.primary_id);
  if (rec.kind === 'fishing') {
    if (spot?.status === 'closed' || spot?.regulation?.status === 'closed') return { key: 'noPlan.all_closed', answer: 'no' };
    if (spot?.status === 'conditions_risk') return { key: 'noPlan.hazardous', answer: 'no' };
    if (spot?.status === 'unresolved' || spot?.regulation?.status === 'unresolved') return { key: 'noPlan.unresolved', answer: 'unsure' };
    return { key: 'verdict.go', answer: 'go' };
  }
  if (rec.kind === 'scouting') return { key: 'verdict.scouting', answer: 'unsure' };
  if (rec.kind === 'species_absent') return { key: 'verdict.absent', answer: 'none' };
  if (rec.kind === 'none') {
    if (rec.case === 'all_closed' || rec.case === 'hazardous') return { key: `noPlan.${rec.case}`, answer: 'no' };
    if (rec.case === 'unresolved') return { key: 'noPlan.unresolved', answer: 'unsure' };
    return { key: 'verdict.none', answer: 'none' };
  }
  return { key: 'verdict.unknown', answer: 'none' };
}

export const ANSWER_LOOK = {
  go: { bg: Skin.goHero, ink: Skin.onGoHero, mark: '✓' },
  unsure: { bg: Skin.unsure, ink: Skin.onUnsure, mark: '?' },
  no: { bg: Skin.no, ink: Skin.onNo, mark: '✗' },
  none: { bg: Skin.card, ink: Skin.ink, mark: '–' },
} as const;
