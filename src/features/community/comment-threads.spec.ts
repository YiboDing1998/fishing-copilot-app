import type { Comment } from '@/services/api/posts';
import { toThreads, withoutComment } from './comment-threads';

const comment = (id: string, parent = ''): Comment => ({
  id,
  parent,
  body: id,
  created: 0,
  author: 'a',
  author_handle: '',
  author_avatar: '',
  mine: false,
  by_owner: false,
  can_delete: false,
  reply_to: null,
  likes: 0,
  liked: false,
});

describe('comment threads', () => {
  it('puts each reply under the comment it belongs to, keeping the order the server sent', () => {
    const got = toThreads([comment('liked'), comment('r1', 'liked'), comment('old'), comment('r2', 'old'), comment('r3', 'liked')]);
    expect(got.map((t) => `${t.root.id}:${t.replies.map((r) => r.id).join(',')}`)).toEqual(['liked:r1,r3', 'old:r2']);
  });

  it('leaves out a reply whose comment is not shown', () => {
    expect(toThreads([comment('r1', 'hidden'), comment('seen')]).map((t) => [t.root.id, t.replies.length])).toEqual([['seen', 0]]);
  });

  it('deleting a comment takes its replies, deleting a reply takes only itself', () => {
    const all = [comment('a'), comment('a1', 'a'), comment('b'), comment('b1', 'b')];
    expect(withoutComment(all, 'a').map((c) => c.id)).toEqual(['b', 'b1']);
    expect(withoutComment(all, 'b1').map((c) => c.id)).toEqual(['a', 'a1', 'b']);
  });
});
