import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { useInfiniteQuery, useQuery, type InfiniteData } from '@tanstack/react-query';
import { peopleApi } from './api/people';
import { postsApi, type FeedScope, type PostPage } from './api/posts';
import { queryClient } from './query';

/** My own posts, public and private, newest first (Me, My posts, the map, card backs). */
export function useMyPosts() {
  return useQuery({ queryKey: ['posts', 'mine'], queryFn: postsApi.mine });
}

type Place = { lat: number; lon: number };
/** `at` is the point a Nearby page was asked around; the following page is asked around the same one. */
type FeedPage = PostPage & { noLocation: boolean; at: Place | null };
type FeedCursor = { before: number; at: Place | null };
const flat = (data: InfiniteData<FeedPage>) => ({ posts: data.pages.flatMap((p) => p.posts), noLocation: data.pages[0].noLocation });

/** Where the phone is, roughly; null when the angler has not allowed location. */
async function here(): Promise<Place | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return null;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
  return { lat: pos.coords.latitude, lon: pos.coords.longitude };
}

/**
 * A community feed: Following, Everyone, or Nearby around where the phone is (empty with noLocation when location
 * is off). It loads a page at a time (fetchNextPage); `data.posts` is every page loaded so far. The community tabs,
 * the map's catches layer and Echo's attach sheet share it.
 *
 * A refresh asks the server again for every page loaded so far, one request each. That is fine while a feed is a
 * few pages long; if anglers scroll through hundreds of posts, refresh page one only and drop the rest.
 */
export function useFeed(scope: FeedScope) {
  return useInfiniteQuery({
    queryKey: ['posts', 'feed', scope],
    initialPageParam: null as FeedCursor | null,
    queryFn: async ({ pageParam }): Promise<FeedPage> => {
      const before = pageParam?.before ?? null;
      if (scope !== 'local') return { ...(await postsApi.feed(scope, null, before)), noLocation: false, at: null };
      // Only page one locates the phone: later pages stay around the same point, so the list does not shift while it grows.
      const at = pageParam?.at ?? (await here());
      if (!at) return { posts: [], next: null, noLocation: true, at: null };
      return { ...(await postsApi.feed(scope, at, before)), noLocation: false, at };
    },
    getNextPageParam: (last) => (last.next === null ? null : { before: last.next, at: last.at }),
    select: flat,
  });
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
