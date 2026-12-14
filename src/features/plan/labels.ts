import type { VerdictKind } from '@/services/api/plan-types';

type Tone = 'go' | 'ok' | 'warn' | 'bad' | 'muted';

/** Spot status → i18n key and tone (same meanings as the web dashboard). */
export const STATUS: Record<string, { key: string; tone: Tone }> = {
  discovered: { key: 'status.discovered', tone: 'muted' },
  checking_regulations: { key: 'status.checking', tone: 'muted' },
  legal_open: { key: 'status.legalOpen', tone: 'ok' },
  closed: { key: 'status.closed', tone: 'bad' },
  unresolved: { key: 'status.unresolved', tone: 'warn' },
  conditions_ok: { key: 'status.conditionsOk', tone: 'ok' },
  conditions_risk: { key: 'status.conditionsRisk', tone: 'bad' },
  infeasible: { key: 'status.infeasible', tone: 'bad' },
  not_checked: { key: 'status.notChecked', tone: 'muted' },
  recommended: { key: 'status.recommended', tone: 'go' },
};

export function verdictOf(kind: VerdictKind | '' | undefined): { key: string; tone: Tone } {
  switch (kind) {
    case 'fishing':
      return { key: 'verdict.go', tone: 'go' };
    case 'scouting':
      return { key: 'verdict.scouting', tone: 'warn' };
    case 'species_absent':
      return { key: 'verdict.absent', tone: 'bad' };
    case 'none':
      return { key: 'verdict.none', tone: 'bad' };
    default:
      return { key: 'verdict.unknown', tone: 'muted' };
  }
}

/** Research steps in the order the server runs them. */
export const STAGES = ['intake', 'discovery', 'rank', 'regulation', 'conditions', 'setup', 'recommend'] as const;
