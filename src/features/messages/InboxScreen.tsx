import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Heart, MessageSquare, UserPlus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { ACTIVITY_KINDS, messagesApi, type ActivityKind } from '@/services/api/messages';
import { useRefreshOnFocus } from '@/services/queries';
import { Block, Fonts, Radius, Spacing, useTheme } from '@/theme';
import { Avatar } from '../people/Avatar';
import { when } from './when';

// Three colour blocks across the top: [block, what is drawn on it].
const TILE: Record<ActivityKind, { icon: typeof Heart; color: string; on: string }> = {
  likes: { icon: Heart, color: Block.coral, on: Block.ink },
  followers: { icon: UserPlus, color: Block.cobalt, on: '#FFFFFF' },
  comments: { icon: MessageSquare, color: Block.lime, on: Block.ink },
};

/** Messages: Likes / New followers / Comments, then the conversations. */
export function InboxScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { data: threads, error: failed, refetch } = useQuery({ queryKey: ['messages', 'threads'], queryFn: messagesApi.threads });
  const error = failed?.message;
  useRefreshOnFocus(refetch);
  const [news, setNews] = useState<Record<ActivityKind, number>>({ likes: 0, followers: 0, comments: 0 });

  const load = useCallback(() => {
    messagesApi.news().then(setNews, () => undefined);
  }, []);
  useFocusEffect(load);
  // Pulling down and "Try again": the counts on the tiles and the list of conversations.
  const reload = () => {
    load();
    void refetch();
  };

  return (
    <Screen
      header={<NavHeader title={t('messages.title')} />}
      onRefresh={reload}
    >
      <View style={styles.tiles}>
        {ACTIVITY_KINDS.map((k) => {
          const Icon = TILE[k].icon;
          return (
            <Pressable
              key={k}
              style={[styles.tile, { backgroundColor: TILE[k].color }]}
              onPress={() => router.push({ pathname: '/messages/activity/[kind]', params: { kind: k } })}
              accessibilityRole="link"
              accessibilityLabel={t(`messages.${k}`)}
            >
              <View style={styles.tileTop}>
                <Icon size={24} color={TILE[k].on} />
                {news[k] ? (
                  <View style={styles.count}>
                    <AppText variant="tiny" style={styles.white}>
                      {news[k] > 99 ? '99+' : news[k]}
                    </AppText>
                  </View>
                ) : null}
              </View>
              {/* Three tiles share the row: "New followers" shrinks to fit rather than being cut off. */}
              <AppText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.tileLabel, { color: TILE[k].on }]}>
                {t(`messages.${k}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {error && !threads ? <ErrorView message={error} onRetry={reload} /> : null}
      {!threads && !error ? <LoadingView /> : null}
      {threads && !threads.length ? <EmptyView title={t('messages.emptyTitle')} text={t('messages.emptyText')} /> : null}
      {threads?.map((th) => (
        <Pressable
          key={th.with.handle}
          style={[styles.row, { backgroundColor: colors.surface }]}
          onPress={() => router.push({ pathname: '/messages/[id]', params: { id: th.with.handle } })}
          accessibilityRole="link"
        >
          <Avatar name={th.with.name} url={th.with.avatar} size={46} />
          <View style={styles.flex}>
            <View style={styles.line}>
              <AppText variant="body" numberOfLines={1} style={styles.flex}>
                {th.with.name}
              </AppText>
              <AppText variant="tiny" tone="secondary">
                {when(th.updated)}
              </AppText>
            </View>
            <View style={styles.line}>
              <AppText variant="caption" tone="secondary" numberOfLines={1} style={styles.flex}>
                {(th.last_mine ? t('messages.me') : '') + th.last}
              </AppText>
              {th.unread ? (
                <View style={styles.unread}>
                  <AppText variant="tiny" style={styles.ink}>
                    {th.unread}
                  </AppText>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', gap: 6 },
  tile: { flex: 1, minHeight: 92, borderRadius: Radius.xl, padding: 14, justifyContent: 'space-between' },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tileLabel: { fontFamily: Fonts.black, fontSize: 15 },
  count: { minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, backgroundColor: Block.ink },
  white: { color: '#FFFFFF' },
  ink: { color: Block.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 2, padding: 10, paddingRight: 14, borderRadius: Radius.xl - 2 },
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  unread: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, backgroundColor: Block.coral },
});
