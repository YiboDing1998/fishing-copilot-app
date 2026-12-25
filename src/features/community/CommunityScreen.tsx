import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Fish, MessageCircle, Plus, ScanSearch, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Screen } from '@/components/ui/screen';
import { ToolButton } from '@/components/ui/tool-button';
import { useTabBarSpace } from '@/components/ui/tab-bar-space';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { messagesApi } from '@/services/api/messages';
import { LOCAL_MILES, type FeedScope } from '@/services/api/posts';
import { useFeed, useRefreshOnFocus } from '@/services/queries';
import { Block, Radius, Spacing, useTheme } from '@/theme';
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
      <Screen tabBarSpace onRefresh={load}>
        <View style={styles.head}>
          <View style={styles.tabs}>
            {TABS.map((k) => (
              <Pressable key={k} onPress={() => pick(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} style={styles.tab}>
                <AppText variant={tab === k ? 'h1' : 'body'} tone={tab === k ? 'default' : 'secondary'}>
                  {k === 'local' ? t('posts.nearby', { miles: LOCAL_MILES }) : t('posts.everyone')}
                </AppText>
              </Pressable>
            ))}
          </View>
          <ToolButton label={t('messages.title')} onPress={() => router.push('/messages')}>
            <MessageCircle size={22} color={colors.text} />
            {unread ? <View style={[styles.badge, { borderColor: colors.surface }]} /> : null}
          </ToolButton>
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
        {posts?.length ? <PostGrid posts={posts} /> : null}
      </Screen>
      <AddButton />
    </View>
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
    <View style={[styles.fab, { bottom }]} pointerEvents="box-none">
      {open ? (
        <View style={[styles.menu, { backgroundColor: colors.surface, borderColor: colors.text }]}>
          <Pressable onPress={() => go('/log')} style={styles.menuItem} accessibilityRole="menuitem">
            <Fish size={20} color={colors.text} />
            <AppText variant="body">{t('log.title')}</AppText>
          </Pressable>
          <Pressable onPress={() => go('/fish-id')} style={styles.menuItem} accessibilityRole="menuitem">
            <ScanSearch size={20} color={colors.text} />
            <AppText variant="body">{t('fishId.title')}</AppText>
          </Pressable>
        </View>
      ) : null}
      <Pressable
        onPress={() => setOpen(!open)}
        style={styles.plus}
        accessibilityRole="button"
        accessibilityLabel={t('posts.add')}
        accessibilityState={{ expanded: open }}
      >
        {open ? <X size={26} color={Block.ink} strokeWidth={3} /> : <Plus size={26} color={Block.ink} strokeWidth={3} />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fab: { position: 'absolute', right: Spacing.md, alignItems: 'flex-end', gap: Spacing.sm },
  // The add button: a coral block with a thick ink outline.
  plus: {
    width: 58,
    height: 58,
    borderRadius: Radius.xl - 3,
    borderWidth: 3,
    borderColor: Block.ink,
    backgroundColor: Block.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menu: { borderRadius: Radius.lg, borderWidth: 2.5, paddingVertical: 4 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: Spacing.md, paddingVertical: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  // The open tab is the page's title; the other waits beside it in small grey type.
  tabs: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.md },
  tab: { justifyContent: 'flex-end' },
  badge: { position: 'absolute', top: 9, right: 9, width: 12, height: 12, borderRadius: 6, borderWidth: 2, backgroundColor: Block.coral },
});
