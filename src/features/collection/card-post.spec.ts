import type { Card } from '@/services/api/collection';
import type { Post } from '@/services/api/posts';
import { postFor } from './card-post';

const card = { species: { code: 'rbt', card_no: 27, name: '虹鳟', family: { code: 'trout', name: '鳟鲑', color: '#5AA6FF' }, rarity: 'SR' } } as Card;
const post = (id: string, species: string | null, photos = 0) =>
  ({ id, species, photos: Array.from({ length: photos }, (_, i) => ({ id: `${id}${i}`, width: 1, height: 1 })) }) as Post;

describe('postFor (the card back shows the angler’s own post of that fish)', () => {
  it('never shows a post of another fish', () => {
    expect(postFor(card, [post('a', 'brown trout', 1), post('b', 'Rainbow Trout ')])?.id).toBe('b');
    expect(postFor(card, [post('a', 'brown trout', 1), post('c', null, 1)])).toBeNull();
  });

  it('takes the newest post with a photo, else the newest post', () => {
    expect(postFor(card, [post('new', 'rainbow trout'), post('old', '虹鳟', 2)])?.id).toBe('old');
    expect(postFor(card, [post('new', 'rainbow trout'), post('old', 'rainbow trout')])?.id).toBe('new');
  });
});
