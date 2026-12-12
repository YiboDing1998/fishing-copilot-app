import { appRoute } from '@/services/api/echo';
import type { Job } from '@/services/api/plan-types';

/** The plans an Echo answer points to (its "done" links and "[name](#/c/<id>)" links in the text), at most two. */
export function planLinks(job: Job): { id: string; text: string }[] {
  const s = job.state;
  const found = [
    ...(s.echo?.done ?? []).map((a) => ({ link: a.link, text: a.text })),
    ...[...(s.answer ?? '').matchAll(/\[([^\]]+)\]\((#\/c\/[^)\s]+)\)/g)].map((m) => ({ link: m[2], text: m[1] })),
  ];
  const out = new Map<string, string>();
  found.forEach(({ link, text }) => {
    const to = appRoute(link);
    if (to?.pathname === '/spot/[id]' && !out.has(to.id)) out.set(to.id, text);
  });
  return [...out].slice(0, 2).map(([id, text]) => ({ id, text }));
}
