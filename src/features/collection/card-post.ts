import type { Card } from '@/services/api/collection';
import type { Post } from '@/services/api/posts';
import { CATALOG_NAMES } from './data/species-art';

/**
 * The angler's newest own post of this card's species, one with a photo first (posts come newest first). Posts name
 * the species in free text (the Log Catch form saves the English name), so it matches the catalog's English name or
 * the name in the app's language.
 */
export function postFor(card: Card, posts: Post[]): Post | null {
  const names = [CATALOG_NAMES[card.species.code]?.en, card.species.name].filter(Boolean).map((n) => n!.toLowerCase());
  const same = posts.filter((p) => p.species && names.includes(p.species.trim().toLowerCase()));
  return same.find((p) => p.photos.length) ?? same[0] ?? null;
}
