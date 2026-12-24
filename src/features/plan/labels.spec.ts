import type { JobState } from '@/services/api/plan-types';
import { answerOf } from './labels';

const plan = (kind: string, spot?: string, extra = {}) =>
  ({ recommendation: { kind, primary_id: 'a', ...extra }, candidates: [{ id: 'a', name: 'Spot', status: spot }] }) as unknown as JobState;

// A closed or unconfirmed spot under a lime "go" would send someone to fish illegally.
it('says go only for a spot confirmed open', () => {
  expect(answerOf(plan('fishing', 'recommended')).answer).toBe('go');
  expect(answerOf(plan('fishing', 'closed')).answer).toBe('no');
  expect(answerOf(plan('fishing', 'conditions_risk')).answer).toBe('no');
  expect(answerOf(plan('fishing', 'unresolved')).answer).toBe('unsure');
  expect(answerOf(plan('scouting', 'unresolved')).answer).toBe('unsure');
  expect(answerOf(plan('none', 'closed', { case: 'all_closed' })).answer).toBe('no');
  expect(answerOf(plan('none', 'unresolved', { case: 'unresolved' })).answer).toBe('unsure');
  expect(answerOf({} as JobState).answer).toBe('none');
});
