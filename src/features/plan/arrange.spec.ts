import type { Job, Message } from '@/services/api/plan-types';
import { arrangeConversation } from './arrange';

const job = (id: string, status: Job['status'], candidates = 0): Job =>
  ({
    id,
    status,
    state: { candidates: Array.from({ length: candidates }, (_, i) => ({ id: `c${i}` })) },
    events: [],
    error: '',
    feedback: null,
  }) as unknown as Job;
const msg = (role: Message['role'], content: string, job_id: string | null = null): Message => ({ role, content, job_id, created: 0 });

describe('arrangeConversation', () => {
  it('puts the latest plan on top and folds the earlier one', () => {
    const jobs = { a: job('a', 'done', 2), b: job('b', 'done', 1) };
    const res = arrangeConversation([msg('user', 'plan 1', 'a'), msg('assistant', '', 'a'), msg('user', 'plan 2', 'b'), msg('assistant', '', 'b')], jobs);
    expect(res.latest?.id).toBe('b');
    expect(res.older.map((j) => j.id)).toEqual(['a']);
    expect(res.thread).toEqual([]);
  });

  it('follows a request that is still running', () => {
    const jobs = { a: job('a', 'running') };
    const res = arrangeConversation([msg('user', 'coho tomorrow?', 'a')], jobs);
    expect(res.running).toBe('a');
    expect(res.thread).toEqual([{ kind: 'user', key: '0', text: 'coho tomorrow?', at: 0, jobId: 'a' }]);
  });
});
