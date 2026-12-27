import type { JobState } from '@/services/api/plan-types';
import { answerOf, isEatWarning, statusOf } from './labels';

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

it('says that a shut pier is shut, not that the fish may not be caught', () => {
  const spot = { id: 'a', name: 'Pacifica Pier', status: 'closed' };
  expect(statusOf({ ...spot, regulation: { status: 'closed', place_closed: { note: { en: '', zh: '' } } } })).toBe('place_closed');
  expect(statusOf({ ...spot, regulation: { status: 'closed' } })).toBe('closed');
});

it('tells an official warning not to eat the catch from the other cautions', () => {
  expect(isEatWarning('不要吃这一带的贝类：加州公共卫生部警告有毒素。')).toBe(true);
  expect(isEatWarning('Do not eat the guts of crab from here: CDPH warns of toxins.')).toBe(true);
  expect(isEatWarning('能不能吃：没能确认这里有没有毒素警告。')).toBe(false);
});
