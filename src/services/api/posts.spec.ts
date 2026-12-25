import { peopleApi } from './people';
import { postsApi } from './posts';

const answer = (body: unknown) => {
  const fetched = jest.fn().mockResolvedValue({ status: 200, ok: true, json: () => Promise.resolve(body) });
  globalThis.fetch = fetched as unknown as typeof fetch;
  return fetched;
};
const asked = (fetched: jest.Mock) => fetched.mock.calls.map(([url, init]) => `${init.method} ${url}`);

describe('feeds a page at a time', () => {
  it('sends the last page’s cursor back, to the feed of the open tab', async () => {
    const fetched = answer({ items: [{ id: 'p1' }], next: 1766600000.5 });
    const first = await postsApi.feed('national', null, null);
    await postsApi.feed('national', null, first.next);
    await postsApi.feed('local', { lat: 47.6, lon: -122.3 }, 1766600000.5);
    await postsApi.feed('following', null, null);
    await postsApi.feed('following', null, 1766600000.5);
    await postsApi.search('skagit 银鲑', 1766600000.5);
    expect(asked(fetched)).toEqual([
      'GET /api/posts/feed?scope=national',
      'GET /api/posts/feed?scope=national&before=1766600000.5',
      'GET /api/posts/feed?scope=local&lat=47.6&lon=-122.3&before=1766600000.5',
      'GET /api/posts/following',
      'GET /api/posts/following?before=1766600000.5',
      'GET /api/posts/search?q=skagit%20%E9%93%B6%E9%B2%91&before=1766600000.5',
    ]);
  });

  it('reads a server that knows no pages, saves or replies as one last page with none of them', async () => {
    answer({ items: [{ id: 'p1', author: 'a' }] });
    const page = await postsApi.feed('national', null, null);
    expect(page.next).toBeNull();
    expect(page.posts[0]).toMatchObject({ id: 'p1', saved: false, saves: 0, liked: false, likes: 0, comments: 0, photos: [] });
    answer({ items: [{ id: 'c1', body: 'hi' }] });
    expect((await postsApi.comments('p1'))[0]).toMatchObject({ id: 'c1', parent: '', reply_to: null, likes: 0, liked: false });
    answer({ handle: 'h1', name: 'A' });
    expect((await peopleApi.get('h1')).blocked).toBe(false);
  });
});

describe('saves, comment likes, replies, reports and blocks', () => {
  it('turns each on with POST and off with DELETE', async () => {
    const fetched = answer({});
    await postsApi.save('p1', true);
    await postsApi.save('p1', false);
    await postsApi.likeComment('c1', true);
    await postsApi.likeComment('c1', false);
    await peopleApi.block('h1');
    await peopleApi.unblock('h1');
    expect(asked(fetched)).toEqual([
      'POST /api/posts/p1/save',
      'DELETE /api/posts/p1/save',
      'POST /api/posts/comments/c1/like',
      'DELETE /api/posts/comments/c1/like',
      'POST /api/people/h1/block',
      'DELETE /api/people/h1/block',
    ]);
  });

  it('says which comment a reply answers, and why something is reported', async () => {
    const fetched = answer({ items: [] });
    await postsApi.comment('p1', 'which lure?', 'c9');
    await postsApi.report('p1', 'spam', '');
    await postsApi.reportComment('c1', 'harassment', 'rude twice');
    await peopleApi.report('h1', 'false', 'not a guide');
    expect(fetched.mock.calls.map(([url, init]) => [url, JSON.parse(init.body)])).toEqual([
      ['/api/posts/p1/comments', { body: 'which lure?', reply_to: 'c9' }],
      ['/api/posts/p1/report', { reason: 'spam', note: '' }],
      ['/api/posts/comments/c1/report', { reason: 'harassment', note: 'rude twice' }],
      ['/api/people/h1/report', { reason: 'false', note: 'not a guide' }],
    ]);
  });
});
