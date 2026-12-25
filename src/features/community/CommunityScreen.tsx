import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Fish, MessageCircle, Plus, ScanSearch, Search } from 'lucide-react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { TopBar } from '@/components/app/top-bar';
import { AppText } from '@/components/ui/app-text';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { useTabBarSpace } from '@/components/ui/tab-bar-space';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { Image } from 'expo-image';
import { mapboxToken } from '@/services/api/geo';
import { messagesApi } from '@/services/api/messages';
import { LOCAL_MILES, postsApi, type Post } from '@/services/api/posts';
import { useFeed, useMyPosts, useRefreshOnFocus } from '@/services/queries';
import { Skin, Spacing, useTheme, round } from '@/theme';
import { PostGrid } from './PostGrid';
import { COMMUNITY_OPEN } from './open';

const TABS = ['explore', 'nearby', 'following'] as const;
type Tab = (typeof TABS)[number];

/** Community (the web app's posts.js page): Explore (every public post), Nearby (within 50 miles), Following, as a
 *  two-column feed; Messages on the left, search on the right. */
export function CommunityScreen() {
  return COMMUNITY_OPEN ? <Feeds /> : <MyCatches />;
}

/** The tab while the community is closed: my own posts, and what comes later. */
function MyCatches() {
  const { t } = useTranslation();
  const { data: posts, error, refetch } = useMyPosts();
  const load = () => void refetch();
  useRefreshOnFocus(refetch);
  return (
    <View style={styles.root}>
      <Screen tabBarSpace onRefresh={load} header={<TopBar />} contentStyle={styles.content}>
        <View style={styles.soon}>
          <AppText style={styles.soonTitle}>{t('soon.title')}</AppText>
          <AppText tone="secondary" style={styles.soonText}>
            {t('soon.text')}
          </AppText>
        </View>
        <SectionTitle title={t('me.myPosts')} />
        {error && !posts ? <ErrorView message={error.message} onRetry={load} /> : null}
        {!posts && !error ? <LoadingView /> : null}
        {posts && !posts.length ? <EmptyView title={t('me.noPostsTitle')} text={t('me.noPostsText')} /> : null}
        {posts?.length ? <PostGrid posts={posts} /> : null}
      </Screen>
      <AddButton />
    </View>
  );
}

function Feeds() {
  const [tab, setTab] = useState<Tab>('explore');
  // null: the search box is closed
  const [query, setQuery] = useState<string | null>(null);
  const searching = query !== null;
  // Each feed is cached: switching tabs or coming back shows the last one at once and refreshes it behind.
  const local = tab === 'nearby' && !searching;
  const feed = useFeed(local ? 'local' : 'national', local || (tab === 'explore' && !searching));
  const other = useQuery({
    queryKey: searching ? ['posts', 'search', query] : ['posts', 'following'],
    queryFn: () => (searching ? postsApi.search(query) : postsApi.following()),
    enabled: searching ? !!query : tab === 'following',
  });
  const own = searching || tab === 'following';
  const active = own ? other : feed;
  const posts = own ? other.data : feed.data?.posts;
  const load = () => void active.refetch();
  useRefreshOnFocus(() => (query !== '' ? active.refetch() : undefined));

  return (
    <View style={styles.root}>
      <Screen
        tabBarSpace
        onRefresh={load}
        header={
          <>
            <TopBar />
            <Head tab={tab} onTab={setTab} query={query} onQuery={setQuery} />
          </>
        }
        contentStyle={styles.content}
      >
        {query === '' ? (
          <Empty name="search" />
        ) : active.error && !posts ? (
          <ErrorView message={active.error.message} onRetry={load} />
        ) : !posts ? (
          <LoadingView />
        ) : posts.length ? (
          <>
            {local && feed.data?.at ? <NearbyMap at={feed.data.at} posts={posts} /> : null}
            <PostGrid posts={posts} />
          </>
        ) : (
          <Empty name={searching ? 'noneFound' : tab === 'following' ? 'followingEmpty' : local && feed.data?.noLocation ? 'needLocation' : 'empty'} />
        )}
      </Screen>
      <AddButton />
    </View>
  );
}

function Empty({ name }: { name: 'search' | 'noneFound' | 'followingEmpty' | 'needLocation' | 'empty' }) {
  const { t } = useTranslation();
  return <EmptyView title={t(name === 'empty' ? 'posts.emptyTitle' : `posts.${name}`)} text={t(`posts.${name}Text`)} />;
}

type HeadProps = { tab: Tab; onTab: (tab: Tab) => void; query: string | null; onQuery: (query: string | null) => void };

/** Messages, the tabs and search; the open search box takes the tabs' place until cancelled (.pt-head.feed). */
function Head({ tab, onTab, query, onQuery }: HeadProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [unread, setUnread] = useState(0);
  useFocusEffect(
    useCallback(() => {
      messagesApi.unread().then(setUnread, () => undefined);
    }, []),
  );
  return (
    <View style={styles.head}>
      <Pressable onPress={() => router.push('/messages')} accessibilityRole="button" accessibilityLabel={t('messages.title')} hitSlop={8} style={styles.side}>
        <MessageCircle size={22} color={colors.text} />
        {unread ? (
          <View style={styles.badge}>
            <AppText style={styles.badgeText}>{unread > 99 ? '99+' : unread}</AppText>
          </View>
        ) : null}
      </Pressable>
      {query === null ? (
        <>
          <View style={styles.tabs}>
            {TABS.map((k) => (
              <Pressable key={k} onPress={() => onTab(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} style={styles.tab}>
                <AppText style={styles.tabText} tone={tab === k ? 'default' : 'secondary'}>
                  {t(`posts.${k}`)}
                </AppText>
                <View style={[styles.underline, { backgroundColor: tab === k ? colors.accent : 'transparent' }]} />
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => onQuery('')} accessibilityRole="button" accessibilityLabel={t('posts.search')} style={styles.side}>
            <Search size={20} color={colors.text} />
          </Pressable>
        </>
      ) : (
        <>
          <TextInput
            autoFocus
            defaultValue={query}
            onSubmitEditing={(e) => onQuery(e.nativeEvent.text.trim())}
            placeholder={t('posts.searchHint')}
            placeholderTextColor={colors.textSecondary}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.search, { color: colors.text }]}
          />
          <Pressable onPress={() => onQuery(null)} accessibilityRole="button" style={styles.cancel}>
            <AppText tone="secondary" style={styles.cancelText}>
              {t('common.cancel')}
            </AppText>
          </Pressable>
        </>
      )}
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
        <View style={styles.menu}>
          <Pressable onPress={() => go('/log')} style={styles.menuItem} accessibilityRole="menuitem">
            <View style={styles.menuIcon}>
              <Fish size={20} color={colors.accent} />
            </View>
            <AppText style={styles.menuText}>{t('log.title')}</AppText>
          </Pressable>
          <Pressable onPress={() => go('/fish-id')} style={styles.menuItem} accessibilityRole="menuitem">
            <View style={styles.menuIcon}>
              <ScanSearch size={20} color={colors.accent} />
            </View>
            <AppText style={styles.menuText}>{t('fishId.title')}</AppText>
          </Pressable>
        </View>
      ) : null}
      <Pressable
        onPress={() => setOpen(!open)}
        style={[styles.plus, { backgroundColor: Skin.press }]}
        accessibilityRole="button"
        accessibilityLabel={t('posts.add')}
        accessibilityState={{ expanded: open }}
      >
        <View style={open && styles.turned}>
          <Plus size={26} color={Skin.onPress} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  map: { height: 170, borderRadius: round(16), overflow: 'hidden', borderWidth: 1 },
  mapNote: {
    position: 'absolute',
    left: 12,
    top: 12,
    backgroundColor: 'rgba(11,19,20,0.85)',
    borderRadius: round(999),
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  mapNoteText: { fontSize: 12.5, fontWeight: '600', color: '#FFFFFF' },
  root: { flex: 1 },
  soon: { marginTop: 12, backgroundColor: Skin.card, borderRadius: round(20), padding: 16, gap: 4 },
  soonTitle: { fontSize: 17, lineHeight: 25, fontWeight: '700' },
  soonText: { fontSize: 14, lineHeight: 22 },
  fab: { position: 'absolute', right: Spacing.md, alignItems: 'flex-end', gap: 12 },
  plus: {
    width: 56,
    height: 56,
    borderRadius: round(20),
    borderWidth: 2.5,
    borderColor: Skin.onPress,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  menu: { alignItems: 'flex-end', gap: 8 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: round(99),
    backgroundColor: Skin.card,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 16,
  },
  menuIcon: { width: 34, height: 34, borderRadius: round(17), backgroundColor: Skin.soft, alignItems: 'center', justifyContent: 'center' },
  menuText: { fontSize: 15, lineHeight: 22, fontWeight: '700' },
  turned: { transform: [{ rotate: '45deg' }] },
  content: { paddingTop: 4 },
  // .pt-head.feed: it stays while the feed scrolls
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 8 },
  side: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  tabs: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 28 },
  tab: { alignItems: 'center', paddingTop: 8 },
  tabText: { fontSize: 17, lineHeight: 25, fontWeight: '600' },
  underline: { height: 3, width: 24, borderRadius: 2, marginTop: 3 },
  badge: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: round(9),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Skin.no,
  },
  badgeText: { color: '#fff', fontSize: 10.5, lineHeight: 14, fontWeight: '700' },
  search: {
    flex: 1,
    minWidth: 0,
    height: 40,
    borderRadius: round(20),
    borderWidth: 1,
    borderColor: Skin.line,
    backgroundColor: Skin.card,
    fontSize: 16,
    paddingHorizontal: 16,
  },
  cancel: { paddingVertical: 8, paddingHorizontal: 4 },
  cancelText: { fontSize: 15 },
});
