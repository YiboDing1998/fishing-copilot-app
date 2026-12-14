import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Fish, MessageCircle, Plus, ScanSearch, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { TopBar } from '@/components/app/top-bar';
import { AppText } from '@/components/ui/app-text';
import { Screen } from '@/components/ui/screen';
import { useTabBarSpace } from '@/components/ui/tab-bar-space';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { Image } from 'expo-image';
import { mapboxToken } from '@/services/api/geo';
import { messagesApi } from '@/services/api/messages';
import { LOCAL_MILES, type FeedScope, type Post } from '@/services/api/posts';
import { useFeed, useRefreshOnFocus } from '@/services/queries';
import { Radius, Spacing, useTheme } from '@/theme';
import { PostGrid } from './PostGrid';

const TABS: FeedScope[] = ['local', 'national'];

/** Community: Nearby (public posts within 50 miles) and Everyone, as a two-column feed; Messages at the top. */
export function CommunityScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [tab, setTab] = useState<FeedScope>('local');
  const [unread, setUnread] = useState(0);
  // Each tab's feed is cached: switching tabs or coming back shows the last feed at once and refreshes it behind.
  const feed = useFeed(tab);
  const posts = feed.data?.posts;
  const noLocation = !!feed.data?.noLocation;
  const error = feed.error?.message;
  const load = () => void feed.refetch();
  useRefreshOnFocus(feed.refetch);
  useFocusEffect(
    useCallback(() => {
      messagesApi.unread().then(setUnread, () => undefined);
    }, []),
  );

  const pick = (k: FeedScope) => setTab(k);

  return (
    <View style={styles.root}>
      <Screen tabBarSpace onRefresh={load} header={<TopBar />}>
        <View style={styles.head}>
          <Pressable
            onPress={() => router.push('/messages')}
            accessibilityRole="button"
            accessibilityLabel={t('messages.title')}
            hitSlop={8}
            style={styles.inbox}
          >
            <MessageCircle size={22} color={colors.text} />
            {unread ? <View style={[styles.badge, { backgroundColor: colors.bad }]} /> : null}
          </Pressable>
          <View style={styles.tabs}>
            {TABS.map((k) => (
              <Pressable key={k} onPress={() => pick(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} style={styles.tab}>
                <AppText style={styles.tabText} tone={tab === k ? 'default' : 'secondary'}>
                  {k === 'local' ? t('posts.nearby', { miles: LOCAL_MILES }) : t('posts.everyone')}
                </AppText>
                <View style={[styles.underline, { backgroundColor: tab === k ? colors.accent : 'transparent' }]} />
              </Pressable>
            ))}
          </View>
          <View style={styles.inbox} />
        </View>
        {error && !posts ? <ErrorView message={error} onRetry={load} /> : null}
        {!posts && !error ? <LoadingView /> : null}
        {posts && !posts.length ? (
          noLocation ? (
            <EmptyView title={t('posts.needLocation')} text={t('posts.needLocationText')} />
          ) : (
            <EmptyView title={t('posts.emptyTitle')} text={t('posts.emptyText')} />
          )
        ) : null}
        {tab === 'local' && posts?.length && feed.data?.at ? <NearbyMap at={feed.data.at} posts={posts} /> : null}
        {posts?.length ? <PostGrid posts={posts} /> : null}
      </Screen>
      <AddButton />
    </View>
  );
}

/** Nearby's small map with the catches on it; tap it to open the catch radar (the web app's posts.js pt-map). */
function NearbyMap({ at, posts }: { at: { lat: number; lon: number }; posts: Post[] }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [key, setKey] = useState('');
  useEffect(() => {
    void mapboxToken().then(setKey);
  }, []);
  const pins = posts
    .filter((p) => p.lat != null && p.lon != null)
    .slice(0, 60)
    .map((p) => `pin-s+${p.mine ? '3b82f6' : 'ef5b5f'}(${(+(p.lon as number)).toFixed(3)},${(+(p.lat as number)).toFixed(3)})`)
    .join(',');
  const pic = key
    ? `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/${pins ? `${pins}/` : ''}${at.lon.toFixed(3)},${at.lat.toFixed(3)},8/600x340@2x?access_token=${key}&attribution=false&logo=false`
    : '';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/radar', params: { lat: String(at.lat), lon: String(at.lon) } })}
      accessibilityRole="button"
      style={[styles.map, { borderColor: colors.border, backgroundColor: colors.surface }]}
    >
      {pic ? <Image source={pic} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <View style={styles.mapNote}>
        <AppText style={styles.mapNoteText}>{t('radar.note', { miles: LOCAL_MILES, count: posts.length })}</AppText>
      </View>
    </Pressable>
  );
}

/** The ＋ at the bottom right: Log a catch, Identify a fish. */
function AddButton() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const bottom = useTabBarSpace();
  const go = (path: '/log' | '/fish-id') => {
    setOpen(false);
    router.push(path);
  };
  return (
    <View style={[styles.fab, { bottom: bottom + 18 }]} pointerEvents="box-none">
      {open ? (
        <View style={[styles.menu, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Pressable onPress={() => go('/log')} style={styles.menuItem} accessibilityRole="menuitem">
            <Fish size={20} color={colors.accentText} />
            <AppText variant="body">{t('log.title')}</AppText>
          </Pressable>
          <Pressable onPress={() => go('/fish-id')} style={styles.menuItem} accessibilityRole="menuitem">
            <ScanSearch size={20} color={colors.accentText} />
            <AppText variant="body">{t('fishId.title')}</AppText>
          </Pressable>
        </View>
      ) : null}
      <Pressable
        onPress={() => setOpen(!open)}
        style={[styles.plus, { backgroundColor: colors.accent }]}
        accessibilityRole="button"
        accessibilityLabel={t('posts.add')}
        accessibilityState={{ expanded: open }}
      >
        {open ? <X size={26} color={colors.onAccent} /> : <Plus size={26} color={colors.onAccent} />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  map: { height: 170, borderRadius: 16, overflow: 'hidden', borderWidth: 1 },
  mapNote: { position: 'absolute', left: 12, top: 12, backgroundColor: 'rgba(11,19,20,0.85)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  mapNoteText: { fontSize: 12.5, fontWeight: '600' },
  root: { flex: 1 },
  fab: { position: 'absolute', right: Spacing.md, alignItems: 'flex-end', gap: Spacing.sm },
  plus: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  menu: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 4 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: Spacing.md, paddingVertical: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: Spacing.sm },
  inbox: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', gap: 28 },
  tab: { alignItems: 'center', gap: 6 },
  tabText: { fontSize: 16, fontWeight: '700' },
  underline: { height: 3, width: 22, borderRadius: 2 },
  badge: { position: 'absolute', top: 6, right: 6, width: 9, height: 9, borderRadius: 5 },
});
