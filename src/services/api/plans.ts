import { request } from './client';
import type { PlanOption, RigState, Candidate, Conversation, ConversationSummary, Job, JobState, Message, PlanTab, RetryStep, TripChoice } from './plan-types';

const arr = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);

/** A retry the app can offer: the server's message, its button label and the token the tap sends back; anything less is no retry. */
const toRetry = (raw: unknown): RetryStep | undefined => {
  const r = (raw ?? {}) as Partial<RetryStep>;
  return [r.message, r.label, r.token].every((s) => typeof s === 'string' && s.trim()) ? (r as RetryStep) : undefined;
};

/**
 * Entry check for a job: the dashboard reads these arrays without guarding, so they are made arrays once
 * here (older saved jobs and running ones may lack them).
 */
export function toJob(raw: unknown): Job {
  const job = (raw ?? {}) as Partial<Job> & { state?: JobState | null };
  const state: JobState = { ...(job.state ?? {}) };
  state.candidates = arr<Candidate>(state.candidates).filter((c) => c && typeof c.id === 'string');
  state.reports = arr(state.reports);
  state.gaps = arr(state.gaps);
  state.changes = arr(state.changes);
  state.done_stages = arr(state.done_stages);
  state.searches = arr(state.searches);
  state.trip_choices = arr<TripChoice>(state.trip_choices).filter(
    (c) => c && [c.reminder_id, c.conversation_id, c.plan_job_id, c.water, c.date].every((s) => typeof s === 'string' && s.trim()),
  );
  state.retry = toRetry(state.retry);
  if (state.recommendation) {
    // Options were plain strings before 12/8 and are {label, request} since (remove the string case a month after).
    const options = arr<string | PlanOption>(state.recommendation.options).map((o) => (typeof o === 'string' ? { label: o, request: o } : o));
    state.recommendation = { ...state.recommendation, options: options.filter((o) => o && o.request) };
  }
  return {
    id: String(job.id ?? ''),
    status: job.status ?? 'failed',
    state,
    events: arr(job.events),
    error: job.error ?? '',
    feedback: job.feedback ?? null,
  };
}

export type ResearchRequest = {
  message: string;
  conversationId?: string | null;
  /** A look-back requested from one particular after-trip card. */
  planJobId?: string;
  /** A normal question about a saved plan. This does not count as going over the trip. */
  contextPlanJobId?: string;
  state?: string;
  location?: string;
  species?: string;
  date?: string;
  forcePlan?: boolean;
  planAnyway?: boolean;
  /** The answer a plan grows from: the plan keeps what it found (copilot/handoff.py). */
  fromJob?: string;
  /** Uploaded pictures (api/echo-pictures.ts), in their order; the message may then be empty. Not with forcePlan. */
  pictures?: string[];
  language: 'en' | 'zh';
};

/** Every source is read on every run (owner 12/18): the web app's list in index.html #sources, in the server's words. */
const ALL_SOURCES = {
  sources: [
    'State agency fishing reports and stocking',
    'Reddit community reports',
    'Local fishing forums',
    'Fishing blogs and guide reports',
    'YouTube fishing videos',
    'X posts',
    'Facebook fishing groups',
  ],
  social: ['reddit', 'youtube', 'x', 'facebook'],
};

export const plansApi = {
  async list(query = ''): Promise<ConversationSummary[]> {
    const data = await request<{ items?: ConversationSummary[] }>(`/api/conversations?q=${encodeURIComponent(query)}`);
    return arr<ConversationSummary>(data.items);
  },

  async get(id: string): Promise<{ conversation: Conversation; jobs: Record<string, Job> }> {
    const data = await request<{ conversation: Conversation; jobs: Record<string, unknown> }>(`/api/conversations/${encodeURIComponent(id)}`);
    const jobs: Record<string, Job> = {};
    Object.entries(data.jobs ?? {}).forEach(([jid, raw]) => {
      if (raw) jobs[jid] = toJob(raw);
    });
    return {
      conversation: { ...data.conversation, messages: arr<Message>(data.conversation?.messages) },
      jobs,
    };
  },

  rename(id: string, title: string): Promise<{ ok: boolean }> {
    return request(`/api/conversations/${encodeURIComponent(id)}`, { method: 'PATCH', body: { title } });
  },

  remove(id: string): Promise<{ ok: boolean }> {
    return request(`/api/conversations/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  start(body: ResearchRequest): Promise<{ conversation_id: string; job_id: string }> {
    return request('/api/research', {
      method: 'POST',
      body: {
        message: body.message,
        conversation_id: body.conversationId ?? undefined,
        plan_job_id: body.planJobId,
        context_plan_job_id: body.contextPlanJobId,
        sidebar: {
          ...ALL_SOURCES,
          state: body.state,
          location: body.location,
          species: body.species,
          date: body.date,
        },
        force_plan: !!body.forcePlan,
        plan_anyway: !!body.planAnyway,
        from_job: body.fromJob ?? '',
        picture_ids: body.pictures,
        language: body.language,
      },
    });
  },

  /** Starts a rig extra: 'products' finds real products, 'image' draws the rig (feedback: what to fix in the last one). */
  async rig(jobId: string, kind: 'products' | 'image' | 'image/approve' | 'stop', body: { feedback?: string } = {}): Promise<RigState> {
    return (await request<{ rig?: RigState }>(`/api/jobs/${encodeURIComponent(jobId)}/rig/${kind}`, { method: 'POST', body })).rig ?? {};
  },

  async job(id: string): Promise<Job> {
    return toJob(await request(`/api/jobs/${encodeURIComponent(id)}`));
  },

  /** Tries a failed step again in its own job (server retry_jobs.py): the same job runs on, to be followed like a new one. */
  retry(id: string, token: string): Promise<{ job_id: string; conversation_id: string }> {
    return request(`/api/jobs/${encodeURIComponent(id)}/retry`, { method: 'POST', body: { retry_token: token } });
  },

  /**
   * A finished plan's sentences in a language, {original: translated}; texts is null while the server is translating.
   * retry: the server could not translate all of it (what it has is in texts). retryToken is sent once, on the user's tap.
   */
  async translate(id: string, language: 'en' | 'zh', retryToken?: string): Promise<{ texts: Record<string, string> | null; retry?: RetryStep }> {
    const res = await request<{ texts?: Record<string, string>; pending?: boolean; retry?: unknown }>(`/api/jobs/${encodeURIComponent(id)}/translate`, {
      method: 'POST',
      body: { language, retry_token: retryToken },
    });
    return { texts: res.pending ? null : (res.texts ?? {}), retry: res.pending ? undefined : toRetry(res.retry) };
  },

  stop(id: string): Promise<{ ok: boolean }> {
    return request(`/api/jobs/${encodeURIComponent(id)}/stop`, { method: 'POST' });
  },

  feedback(id: string, rating: 1 | -1, comment: string): Promise<{ ok: boolean }> {
    return request(`/api/jobs/${encodeURIComponent(id)}/feedback`, { method: 'POST', body: { rating, comment } });
  },

  /** "Get the latest intel": a quick re-check of a finished plan for its day or another one; `tabs` for only those. */
  refresh(jobId: string, date: string, language: 'en' | 'zh', tabs: PlanTab[]): Promise<{ conversation_id: string; job_id: string }> {
    return request(`/api/jobs/${encodeURIComponent(jobId)}/refresh`, { method: 'POST', body: { date, sidebar: ALL_SOURCES, language, tabs } });
  },
};
