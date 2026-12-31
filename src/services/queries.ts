import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { infiniteQueryOptions, useInfiniteQuery, useQuery, type InfiniteData } from '@tanstack/react-query';
import { peopleApi } from './api/people';
import { postsApi, type FeedScope, type Post, type PostPage } from './api/posts';
import { queryClient } from './query';

/** My own posts, public and private, newest first (Me, My posts, the map, card backs). */
export function useMyPosts() {
  return useQuery({ queryKey: ['posts', 'mine'], queryFn: postsApi.mine });
}

type Place = { lat: number; lon: number };
type FeedPage = PostPage & { noLocation: boolean };
const flat = (data: InfiniteData<FeedPage>) => ({ posts: data.pages.flatMap((p) => p.posts), noLocation: data.pages[0].noLocation });

/** Where the phone is, roughly; null when the angler has not allowed location. */
async function here(): Promise<Place | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return null;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
  return { lat: pos.coords.latitude, lon: pos.coords.longitude };
}

// The point the Nearby feed was last asked around. It lives in memory only: cached pages are written to the phone
// for a week, and where the angler was must not be written with them.
let nearby: Place | null = null;

/** What useFeed asks for; apart from the hook so a test can look at what ends up in the cache. */
export const feedOptions = (scope: FeedScope) =>
  infiniteQueryOptions({
    queryKey: ['posts', 'feed', scope],
    initialPageParam: null as number | null,
    queryFn: async ({ pageParam }): Promise<FeedPage> => {
      if (scope !== 'local') return { ...(await postsApi.feed(scope, null, pageParam)), noLocation: false };
      // Only page one locates the phone: later pages stay around the same point, so the list does not shift while it
      // grows. After a restart the point is gone, and the next page locates again.
      if (pageParam === null || !nearby) nearby = await here();
      if (!nearby) return { posts: [], next: null, noLocation: true };
      return { ...(await postsApi.feed(scope, nearby, pageParam)), noLocation: false };
    },
    getNextPageParam: (last) => last.next,
    select: flat,
  });

/**
 * A community feed: Following, Everyone, or Nearby around where the phone is (empty with noLocation when location
 * is off). It loads a page at a time (fetchNextPage); `data.posts` is every page loaded so far. The community tabs,
 * the map's catches layer and Echo's attach sheet share it.
 *
 * A refresh asks the server again for every page loaded so far, one request each. That is fine while a feed is a
 * few pages long; if anglers scroll through hundreds of posts, refresh page one only and drop the rest.
 */
export function useFeed(scope: FeedScope) {
  return useInfiniteQuery(feedOptions(scope));
}

/** How long a search stays in the cache after its page closes: results are not worth keeping on the phone for a week. */
const SEARCH_KEEP = 5 * 60 * 1000;

/** Public posts matching the words, a page at a time; idle until there is something to search for. */
export function usePostSearch(q: string) {
  return useInfiniteQuery({
    queryKey: ['posts', 'search', q],
    initialPageParam: null as number | null,
    queryFn: ({ pageParam }) => postsApi.search(q, pageParam),
    getNextPageParam: (last) => last.next,
    select: (data) => data.pages.flatMap((p) => p.posts),
    enabled: !!q,
    gcTime: SEARCH_KEEP,
  });
}

/** Anglers whose public name matches the words. */
export function usePeopleSearch(q: string) {
  return useQuery({ queryKey: ['people', 'search', q], queryFn: () => peopleApi.search(q), enabled: !!q, gcTime: SEARCH_KEEP });
}

/** The posts I saved, last saved first. */
export function useSavedPosts() {
  return useQuery({ queryKey: ['posts', 'saved'], queryFn: postsApi.saved });
}

/** The posts I liked, last liked first. */
export function useLikedPosts() {
  return useQuery({ queryKey: ['posts', 'liked'], queryFn: postsApi.liked });
}

/**
 * A like given or taken back: the new count goes into every cached list that holds the post (feeds, searches, mine,
 * saved), so its card shows it everywhere without loading those lists again. The Liked list itself is loaded again.
 */
export function likeChanged(id: string, like: { liked: boolean; likes: number }) {
  const fix = (p: Post) => (p.id === id ? { ...p, ...like } : p);
  queryClient.setQueriesData<unknown>({ queryKey: ['posts'] }, (data: unknown) => {
    if (Array.isArray(data)) return (data as Post[]).map(fix);
    const paged = data as InfiniteData<PostPage> | undefined;
    // Anything else under ['posts'] is not a list of posts and stays as it is.
    return paged?.pages ? { ...paged, pages: paged.pages.map((page) => ({ ...page, posts: page.posts.map(fix) })) } : data;
  });
  void queryClient.invalidateQueries({ queryKey: ['posts', 'liked'] });
}

/**
 * After a block or an unblock every list of posts and people is out of date (the two no longer meet, or meet again),
 * and so are the message threads.
 */
export function refreshAfterBlock() {
  for (const key of ['posts', 'people', 'messages']) void queryClient.invalidateQueries({ queryKey: [key] });
}

/** My profile as others see it (Me, Edit profile, card backs). */
export function useMyProfile() {
  return useQuery({ queryKey: ['people', 'me'], queryFn: peopleApi.me });
}

/**
 * Refetches when the screen comes back into view (a tab switched to, a page popped back to). The first focus is
 * skipped: the query has just loaded or is loading.
 */
export function useRefreshOnFocus(refetch: () => unknown) {
  const first = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      void refetch();
    }, [refetch]),
  );
}
