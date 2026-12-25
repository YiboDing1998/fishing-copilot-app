import type { Job, Message } from '@/services/api/plan-types';

export type ThreadItem =
  | { kind: 'user'; key: string; text: string; at?: number; jobId?: string | null }
  /** picked: what the angler said next, for a question already answered. */
  | { kind: 'job'; key: string; job: Job; at?: number; picked?: string }
  | { kind: 'text'; key: string; text: string; at?: number };

export type Arranged = {
  latest: Job | null;
  older: Job[];
  thread: ThreadItem[];
  /** A job still queued or running, to follow. */
  running: string | null;
  nextQuestions: string[];
};

export const isPlan = (job: Job | undefined | null): job is Job =>
  !!job && (job.state.candidates?.length ?? 0) > 0 && job.status !== 'answered' && job.status !== 'clarify';

const ACTIVE = new Set(['queued', 'running']);

/**
 * How a spot page lays out a conversation (same rules as the web spot page):
 * the latest plan on top, earlier plans folded, then questions and answers. A plan's own request is not
 * repeated in the thread; a request whose job never answered (stopped or cut off) shows its job inline.
 */
export function arrangeConversation(messages: Message[], jobs: Record<string, Job>): Arranged {
  const plans = messages.filter((m) => m.role === 'assistant' && m.job_id && isPlan(jobs[m.job_id])).map((m) => jobs[m.job_id as string]);
  const latest = plans.length ? plans[plans.length - 1] : null;
  const answered = new Set(messages.filter((m) => m.role === 'assistant').map((m) => m.job_id));
  const thread: ThreadItem[] = [];
  let running: string | null = null;

  messages.forEach((m, i) => {
    const job = m.job_id ? jobs[m.job_id] : undefined;
    const key = `${i}`;
    if (m.role === 'user') {
      if (m.job_id && !answered.has(m.job_id)) {
        thread.push({ kind: 'user', key, text: m.content, at: m.created, jobId: m.job_id });
        if (job && ACTIVE.has(job.status)) running = m.job_id;
        else if (job) thread.push({ kind: 'job', key: `${key}j`, job });
        return;
      }
      const next = messages[i + 1];
      if (next && next.role === 'assistant' && next.job_id && isPlan(jobs[next.job_id])) return;
      thread.push({ kind: 'user', key, text: m.content, at: m.created, jobId: m.job_id });
      return;
    }
    if (isPlan(job)) return;
    const after = messages[i + 1];
    if (job) thread.push({ kind: 'job', key, job, at: m.created, picked: after?.role === 'user' ? after.content : undefined });
    else thread.push({ kind: 'text', key, text: m.content, at: m.created });
  });

  let nextQuestions: string[] = [];
  const last = messages[messages.length - 1];
  for (let i = messages.length - 1; i >= 0; i--) {
    const job = messages[i].role === 'assistant' && messages[i].job_id ? jobs[messages[i].job_id as string] : undefined;
    if (!job) continue;
    // Which fish is in the photo is asked once: after the next answer it is settled, and older questions show again.
    if (job.state.species_to_confirm && messages[i] !== last) continue;
    if (job.state.next_questions?.length) {
      nextQuestions = job.state.next_questions;
      break;
    }
    if (isPlan(job)) {
      nextQuestions = job.state.recommendation?.next_questions ?? [];
      break;
    }
  }

  return { latest, older: plans.slice(0, -1).reverse(), thread, running, nextQuestions: running ? [] : nextQuestions };
}
