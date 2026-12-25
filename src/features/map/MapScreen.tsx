import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { dialog } from '@/components/ui/dialog';
import { ErrorView } from '@/components/ui/state-views';
import { useTabBarSpace } from '@/components/ui/tab-bar-space';
import { currentLanguage } from '@/i18n';
import { feedbackApi } from '@/services/api/feedback';
import { mapRead } from '@/services/api/map';
import { postsApi } from '@/services/api/posts';
import { watchesApi } from '@/services/api/watches';
import { useFeed, useMyPosts, useRefreshOnFocus } from '@/services/queries';
import { prefs } from '@/storage';
import { useTheme } from '@/theme';
import { COMMUNITY_OPEN } from '../community/open';
import { MapWebView, type MapWebViewHandle } from './MapWebView';
import { mapPage, type PageMessage } from './page';

let used = false; // told the server in this run of the app
const SAVED = 'map.web-layers';
// One empty list, so data that has not come yet does not count as a change.
const NONE: never[] = [];

/** The phone's position for the page, or a browser's error code: 1 refused, 2 not known (or not asked yet). */
async function whereAmI(ask: boolean) {
  const perm = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
  // Never 1 after a tap: Mapbox's find-me button would stay off even once location is allowed.
  if (!perm.granted) return { code: ask || perm.canAskAgain ? 2 : 1, refused: ask };
  const { coords, timestamp } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { coords, timestamp };
}

/** Map: the web app's Mapbox map (page.ts) with my followed spots, my catches and everyone's from the app's queries. */
export function MapScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const language = currentLanguage();
  const web = useRef<MapWebViewHandle>(null);
  const [opening, setOpening] = useState(1); // counts up to open the page again
  const [state, setState] = useState<'loading' | 'up' | 'made'>('loading');
  const [failed, setFailed] = useState<string | null>(null);

  const reopen = useCallback(() => {
    setState('loading');
    setFailed(null);
    setOpening((n) => n + 1);
  }, []);
  // The page is written once per opening and language: a layer chosen on it must not load it again.
  const html = useMemo(
    () => mapPage({ language, top: insets.top, layers: prefs.get(SAVED) ?? null }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [language, insets.top, opening],
  );
  const run = (name: string, ...args: unknown[]) => web.current?.run(`${name}(${args.map((a) => JSON.stringify(a)).join(',')})`);

  // The lists come from the phone's cache, so the pins are there the moment the map opens; each visit refreshes them.
  const watches = useQuery({ queryKey: ['watches'], queryFn: watchesApi.list });
  const feed = useFeed('national', COMMUNITY_OPEN);
  const myPosts = useMyPosts();
  useRefreshOnFocus(watches.refetch);
  useRefreshOnFocus(() => (COMMUNITY_OPEN ? feed.refetch() : undefined));
  useRefreshOnFocus(myPosts.refetch);
  const spots = useMemo(() => (watches.data ?? NONE).filter((w) => w.point), [watches.data]);
  const posts = useMemo(() => (COMMUNITY_OPEN ? (feed.data?.posts ?? NONE).filter((p) => !p.mine) : NONE), [feed.data]);
  const mine = myPosts.data ?? NONE;
  const up = state !== 'loading';
  useEffect(() => {
    if (up) run('fcLists', spots, mine, posts);
  }, [up, spots, mine, posts]);

  const made = state === 'made';
  useFocusEffect(
    useCallback(() => {
      if (made) run('fcShown');
    }, [made]),
  );

  // Opened from a post's "See on the map" (its place and card) or a plan's spot (its point). `at` tells a second tap apart.
  const { post, spot, at } = useLocalSearchParams<{ post?: string; spot?: string; at?: string }>();
  useEffect(() => {
    if (made && spot) run('fcFocus', JSON.parse(spot));
  }, [made, spot, at]);
  useEffect(() => {
    if (!made || !post) return;
    postsApi.get(post).then(
      (p) => run('fcFocus', p),
      (e: Error) => setFailed(e.message),
    );
  }, [made, post, at]);

  const onMessage = useCallback(
    async (data: string) => {
      const m = JSON.parse(data) as PageMessage;
      if (m.kind === 'ask') {
        const answer = await mapRead(m.path);
        run('fcAnswer', m.id, answer);
        // Without its token Mapbox draws nothing at all, and says nothing.
        if (m.path === '/api/config/map') {
          const { token, error } = answer.data as { token?: string; error?: string };
          if (!token) setFailed(error || t('map.failed'));
        }
      } else if (m.kind === 'where') {
        const answer = await whereAmI(m.ask).catch(() => ({ code: 2, refused: false }));
        run('fcAnswer', m.id, answer);
        if ('refused' in answer && answer.refused && !m.noted) dialog(t('map.locationRefused'));
      } else if (m.kind === 'layers') prefs.set(SAVED, m.value);
      else if (m.kind === 'up' || m.kind === 'made') setState(m.kind);
      else if (m.kind === 'failed') setFailed([t('map.failed'), m.reason].filter(Boolean).join(' '));
      else if (m.kind === 'used') {
        if (!used) feedbackApi.mapUsed().catch(() => undefined);
        used = true;
      } else if (m.kind === 'plan') router.push({ pathname: '/spot/[id]', params: { id: m.id } });
      else if (m.kind === 'post') router.push({ pathname: '/post/[id]', params: { id: m.id } });
    },
    [t],
  );

  return (
    <View style={styles.root}>
      {/* The map ends at the tab bar, as in the web app (its zoom and find-me buttons stay visible above it) */}
      <View style={[styles.box, { bottom: tabSpace }]}>
        <MapWebView key={`${opening}-${language}-${insets.top}`} ref={web} html={html} onMessage={onMessage} onGone={reopen} />
        {failed || !made ? (
          <View style={[styles.cover, { backgroundColor: colors.background }]}>
            {failed ? <ErrorView message={failed} onRetry={reopen} /> : <ActivityIndicator color={colors.accent} />}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  box: { position: 'absolute', top: 0, left: 0, right: 0 },
  cover: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
});
