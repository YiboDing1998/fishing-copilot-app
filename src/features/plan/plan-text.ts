import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { currentLanguage } from '@/i18n';
import type { Job } from '@/services/api/plan-types';
import { plansApi } from '@/services/api/plans';

const FINISHED = ['done', 'stopped', 'failed'];
// The server translates in the background and answers "pending" until it is done: asked every 4 s, 3 minutes at most.
const EVERY_MS = 4000;
const MOST_ASKS = 45;

/** The same data with every text that has a translation replaced by it. */
export function swapTexts<T>(node: T, texts: Record<string, string>): T {
  if (typeof node === 'string') return (Object.hasOwn(texts, node) ? texts[node] : node) as T;
  if (Array.isArray(node)) return node.map((v) => swapTexts(v, texts)) as T;
  if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, swapTexts(v, texts)])) as T;
  return node;
}

/**
 * A plan with its sentences in the app's language (the web app's translate.js): shown as written first, then again when
 * the server's translation is there. Quotes, names and links stay as they are (copilot/plan_translate.py).
 */
export function usePlanInLanguage<J extends Job | null | undefined>(job: J): J {
  const lang = currentLanguage();
  const s = job?.state;
  const wanted = !!job && FINISHED.includes(job.status) && !!(s?.candidates || s?.recommendation) && (lang === 'zh' || s?.language === 'zh');
  const { data } = useQuery({
    queryKey: ['plan-text', job?.id, lang],
    queryFn: () => plansApi.translate(job?.id ?? '', lang),
    enabled: wanted,
    staleTime: (q) => (q.state.data?.texts ? Infinity : 0), // a finished plan's text does not change
    refetchInterval: (q) => (q.state.data && !q.state.data.texts && q.state.dataUpdateCount < MOST_ASKS ? EVERY_MS : false),
  });
  const texts = wanted ? data?.texts : null;
  return useMemo(() => (job && texts && Object.keys(texts).length ? { ...job, state: swapTexts(job.state, texts) } : job), [job, texts]);
}
