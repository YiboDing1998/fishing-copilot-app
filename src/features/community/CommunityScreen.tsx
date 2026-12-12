import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { Fish, MessageCircle, Plus, ScanSearch, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Screen } from '@/components/ui/screen';
import { useTabBarSpace } from '@/components/ui/tab-bar-space';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { messagesApi } from '@/services/api/messages';
import { LOCAL_MILES, postsApi, type FeedScope, type Post } from '@/services/api/posts';
import { Radius, Spacing, useTheme } from '@/theme';
import { PostGrid } from './PostGrid';

const TABS: FeedScope[] = ['local', 'national'];

/** Community: Nearby (public posts within 50 miles) and Everyone, as a two-column feed; Messages at the top. */
export function CommunityScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [tab, setTab] = useState<FeedScope>('local');
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [noLocation, setNoLocation] = useState(false);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async (scope: FeedScope) => {
    try {
      let at = null;
      if (scope === 'local') {
        const permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted) {
          setNoLocation(true);
          setPosts([]);
          return;
        }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
        at = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      }
      setNoLocation(false);
      setPosts(await postsApi.feed(scope, at));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load(tab);
      messagesApi.unread().then(setUnread, () => undefined);
    }, [load, tab]),
  );

  const pick = (k: FeedScope) => {
    if (k === tab) return;
    setPosts(null);
    setTab(k);
  };

  return (
    <View style={styles.root}>
      <Screen tabBarSpace onRefresh={() => void load(tab)}>
        <View style={styles.head}>
          <View style={styles.tabs}>
            {TABS.map((k) => (
              <Pressable key={k} onPress={() => pick(k)} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} style={styles.tab}>
                <AppText variant={tab === k ? 'h2' : 'body'} tone={tab === k ? 'default' : 'secondary'}>
                  {k === 'local' ? t('posts.nearby', { miles: LOCAL_MILES }) : t('posts.everyone')}
                </AppText>
                <View style={[styles.underline, { backgroundColor: tab === k ? colors.accent : 'transparent' }]} />
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => router.push('/messages')} accessibilityRole="button" accessibilityLabel={t('messages.title')} hitSlop={8}>
            <MessageCircle size={24} color={colors.text} />
            {unread ? <View style={[styles.badge, { backgroundColor: colors.bad }]} /> : null}
          </Pressable>
        </View>
        {error && !posts ? <ErrorView message={error} onRetry={() => void load(tab)} /> : null}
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
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tabs: { flexDirection: 'row', gap: Spacing.lg },
  tab: { alignItems: 'center', gap: 4 },
  underline: { height: 3, width: 22, borderRadius: 2 },
  badge: { position: 'absolute', top: -2, right: -2, width: 9, height: 9, borderRadius: 5 },
});
