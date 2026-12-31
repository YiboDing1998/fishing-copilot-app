import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { currentLanguage } from '@/i18n';
import type { Job } from '@/services/api/plan-types';
import { plansApi } from '@/services/api/plans';

const FINISHED = ['done', 'stopped', 'failed'];
// The server translates in the background and answers "pending" until it is done: asked every 4 s, 3 minutes at most.
const EVERY_MS = 4000;
const MOST_ASKS = 45;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The same data with every text that has a translation replaced by it. */
export function swapTexts<T>(node: T, texts: Record<string, string>): T {
  if (typeof node === 'string') return (Object.hasOwn(texts, node) ? texts[node] : node) as T;
  if (Array.isArray(node)) return node.map((v) => swapTexts(v, texts)) as T;
  if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, swapTexts(v, texts)])) as T;
  return node;
}

/** A finished plan's translation: asked for once per plan and language, shared by everything on the page that shows it. */
function usePlanText(job: Job | null | undefined) {
  const lang = currentLanguage();
  const s = job?.state;
  // A plan waiting for the retry of its own step is not translated yet: the server answers {} then, which is not its text.
  const wanted = !!job && FINISHED.includes(job.status) && !s?.retry && !!(s?.candidates || s?.recommendation) && (lang === 'zh' || s?.language === 'zh');
  const queryKey = ['plan-text', job?.id, lang];
  const { data } = useQuery({
    queryKey,
    queryFn: () => plansApi.translate(job?.id ?? '', lang),
    enabled: wanted,
    // A whole translation does not change. One with a part missing is asked for again when the plan is opened again:
    // the server does no work for that (only for a tap on Retry) and answers with the retry as it is now.
    staleTime: (q) => (q.state.data?.texts && !q.state.data.retry ? Infinity : 0),
    refetchInterval: (q) => (q.state.data && !q.state.data.texts && q.state.dataUpdateCount < MOST_ASKS ? EVERY_MS : false),
  });
  return { text: wanted ? data : undefined, queryKey, lang };
}

/**
 * A plan with its sentences in the app's language (the web app's translate.js): shown as written first, then again when
 * the server's translation is there. Quotes, names and links stay as they are (copilot/plan_translate.py).
 */
export function usePlanInLanguage<J extends Job | null | undefined>(job: J): J {
  const texts = usePlanText(job).text?.texts;
  return useMemo(() => (job && texts && Object.keys(texts).length ? { ...job, state: swapTexts(job.state, texts) } : job), [job, texts]);
}

/**
 * A plan the server could not translate all of (server V1.4): its notice, and the retry behind the notice's button
 * (translate.js fetchFor with a retry). The token goes once, with the tap; then the app asks as it does on opening,
 * every 4 s, until the server is done. The sentences translated already stay on the page all along.
 */
export function usePlanTextRetry(job: Job | null | undefined) {
  const client = useQueryClient();
  const { text, queryKey, lang } = usePlanText(job);
  const problem = text?.retry;
  const retry = async () => {
    let next = await plansApi.translate(job?.id ?? '', lang, problem?.token);
    for (let asks = 1; !next.texts && asks < MOST_ASKS; asks++) {
      await wait(EVERY_MS);
      next = await plansApi.translate(job?.id ?? '', lang);
    }
    if (!next.texts) throw new Error(problem?.message); // still at work after 3 minutes: the notice stays, to tap again
    client.setQueryData(queryKey, next); // whole now, or with the new retry when a part is still missing
  };
  return { problem, retry };
}
