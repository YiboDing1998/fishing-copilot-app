import type { Post } from '@/services/api/posts';
import { METHODS } from '../log/methods';

const LISTED = new Set(METHODS.flatMap((group) => group.items.map(([en]) => `${group.kind}:${en}`)));

/**
 * What an attached post tells Echo besides its title and link. My own post goes whole. Someone else's goes only as
 * what the catch form fixes: the day, the measured size and a method from the list. What its author typed freely (the
 * rig, the size in words, the note) stays out, because the line travels inside my own message and Echo acts on what
 * it reads there.
 *
 * This narrows what a stranger can say to Echo through my message; it does not close it (the water and the fish in the
 * title are the author's words too, cut to TITLE_MAX). Closing it is the server's part: read the post by its link and
 * treat it as quoted data.
 */
export function postFacts(p: Pick<Post, 'fished_on' | 'size' | 'method' | 'rig' | 'length_in' | 'weight_lb'>, mine: boolean): string {
  const facts = mine
    ? [p.fished_on, p.size, p.method, p.rig]
    : [p.fished_on, p.length_in && `${p.length_in} in`, p.weight_lb && `${p.weight_lb} lb`, p.method && LISTED.has(p.method) ? p.method : null];
  return facts.filter(Boolean).join(' · ');
}

/** The longest title of someone else's post that goes into my message. */
export const TITLE_MAX = 80;
