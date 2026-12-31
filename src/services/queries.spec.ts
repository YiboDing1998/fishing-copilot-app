import { QueryClient, dehydrate } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { postsApi, type Post } from './api/posts';
import { queryClient } from './query';
import { feedOptions, likeChanged } from './queries';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));
jest.mock('expo-location', () => ({
  Accuracy: { Low: 2 },
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  getCurrentPositionAsync: jest.fn(() => Promise.resolve({ coords: { latitude: 47.6101, longitude: -122.2015 } })),
}));
jest.mock('./api/posts', () => ({ postsApi: { feed: jest.fn() } }));
jest.mock('./query', () => {
  const { QueryClient: Client } = jest.requireActual<typeof import('@tanstack/react-query')>('@tanstack/react-query');
  return { queryClient: new Client() };
});

describe('the Nearby feed', () => {
  it('is asked around where the phone is, and that point is not written to the phone with the cached pages', async () => {
    jest.mocked(postsApi.feed).mockResolvedValueOnce({ posts: [], next: 40 }).mockResolvedValueOnce({ posts: [], next: null });
    const client = new QueryClient();

    await client.fetchInfiniteQuery({ ...feedOptions('local'), pages: 2 });

    const here = { lat: 47.6101, lon: -122.2015 };
    expect(postsApi.feed).toHaveBeenNthCalledWith(1, 'local', here, null);
    // Page two stays around the same point: the phone is located once.
    expect(postsApi.feed).toHaveBeenNthCalledWith(2, 'local', here, 40);
    expect(Location.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
    const written = JSON.stringify(dehydrate(client));
    expect(written).not.toContain('47.61');
    expect(written).not.toContain('122.2');
    client.clear();
  });
});

describe('a like given on the post page', () => {
  // A cached query holds a timer until it is dropped (gcTime); without this the test worker cannot exit.
  afterEach(() => queryClient.clear());

  it('shows on the post\'s card in every list, so the next tap there does not take it back', () => {
    const post = { id: 'p1', liked: false, likes: 2 } as Post;
    const other = { id: 'p2', liked: false, likes: 0 } as Post;
    queryClient.setQueryData(['posts', 'feed', 'national'], { pages: [{ posts: [post, other], next: null, noLocation: false }], pageParams: [null] });
    queryClient.setQueryData(['posts', 'mine'], [post]);
    queryClient.setQueryData(['posts', 'settings'], { personalize: true });

    likeChanged('p1', { liked: true, likes: 3 });

    const feed = queryClient.getQueryData<{ pages: { posts: Post[] }[] }>(['posts', 'feed', 'national']);
    expect(feed?.pages[0].posts).toEqual([{ id: 'p1', liked: true, likes: 3 }, other]);
    expect(queryClient.getQueryData(['posts', 'mine'])).toEqual([{ id: 'p1', liked: true, likes: 3 }]);
    // Not a list of posts: left alone.
    expect(queryClient.getQueryData(['posts', 'settings'])).toEqual({ personalize: true });
  });

  it('does not pass a list off as just loaded: one without the post, or one waiting to be loaded again', async () => {
    const hour = Date.now() - 3_600_000;
    queryClient.setQueryData(['posts', 'saved'], [{ id: 'p2', liked: false, likes: 0 }], { updatedAt: hour });
    queryClient.setQueryData(['posts', 'mine'], [{ id: 'p1', liked: false, likes: 2 }], { updatedAt: hour });
    await queryClient.invalidateQueries({ queryKey: ['posts'], refetchType: 'none' });

    likeChanged('p1', { liked: true, likes: 3 });

    for (const key of [['posts', 'saved'], ['posts', 'mine']]) {
      expect(queryClient.getQueryState(key)).toMatchObject({ isInvalidated: true, dataUpdatedAt: hour });
    }
    expect(queryClient.getQueryData(['posts', 'mine'])).toEqual([{ id: 'p1', liked: true, likes: 3 }]);
  });

  it('is still there after a feed that was loading its next page has finished', async () => {
    const post = { id: 'p1', liked: false, likes: 2 } as Post;
    let arrive = (_page: { posts: Post[]; next: null }) => {};
    jest
      .mocked(postsApi.feed)
      .mockClear()
      .mockResolvedValueOnce({ posts: [post], next: 40 })
      // Loading on: the first page is asked again (still not liked), then the second, which is slow.
      .mockResolvedValueOnce({ posts: [post], next: 40 })
      .mockImplementationOnce(() => new Promise((resolve) => (arrive = resolve)));
    await queryClient.fetchInfiniteQuery(feedOptions('national'));
    const more = queryClient.fetchInfiniteQuery({ ...feedOptions('national'), pages: 2, staleTime: 0 });
    await new Promise<void>((resolve) => setImmediate(() => resolve()));
    expect(postsApi.feed).toHaveBeenCalledTimes(3);

    // The heart is tapped while the second page is on its way.
    likeChanged('p1', { liked: true, likes: 3 });
    arrive({ posts: [], next: null });
    await more;
    await new Promise<void>((resolve) => setImmediate(() => resolve()));

    const feed = queryClient.getQueryData<{ pages: { posts: Post[] }[] }>(['posts', 'feed', 'national']);
    expect(feed?.pages[0].posts).toEqual([{ id: 'p1', liked: true, likes: 3 }]);
  });
});
