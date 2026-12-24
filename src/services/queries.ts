import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { useQuery } from '@tanstack/react-query';
import { peopleApi } from './api/people';
import { postsApi, type FeedScope } from './api/posts';
import { quotaApi } from './api/quota';

/** My own posts, public and private, newest first (Me, My posts, the map, card backs). */
export function useMyPosts() {
  return useQuery({ queryKey: ['posts', 'mine'], queryFn: postsApi.mine });
}

/**
 * A community feed: Everyone, or Nearby around where the phone is (empty with noLocation when location is off). The
 * community tabs and the map's catches layer share it.
 */
export function useFeed(scope: FeedScope, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['posts', 'feed', scope],
    queryFn: async () => {
      if (scope === 'national') return { posts: await postsApi.feed(scope), noLocation: false, at: null };
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) return { posts: [], noLocation: true, at: null };
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      const at = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      // `at`: where Nearby was measured from (its small map and the radar start there)
      return { posts: await postsApi.feed(scope, at), noLocation: false, at };
    },
  });
}

/** My profile as others see it (Me, Edit profile, card backs). */
export function useMyProfile() {
  return useQuery({ queryKey: ['people', 'me'], queryFn: peopleApi.me });
}

/** What is left of the usage allowance (Me, and the estimates under buttons). */
export function useQuota() {
  return useQuery({ queryKey: ['quota'], queryFn: quotaApi.left });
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
