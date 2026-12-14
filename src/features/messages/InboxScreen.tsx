import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Heart, MessageCircle, User } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { ACTIVITY_KINDS, messagesApi, type ActivityKind } from '@/services/api/messages';
import { useRefreshOnFocus } from '@/services/queries';
import { Spacing, useTheme, withAlpha } from '@/theme';
import { Avatar } from '../people/Avatar';
import { when } from './when';

const TILE: Record<ActivityKind, { icon: typeof Heart; color: string }> = {
  likes: { icon: Heart, color: '#EF5B5F' },
  followers: { icon: User, color: '#4A90E2' },
  comments: { icon: MessageCircle, color: '#3FB27F' },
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

  return (
    <Screen
      header={<NavHeader title={t('messages.title')} />}
      onRefresh={() => {
        load();
        void refetch();
      }}
    >
      <View style={styles.tiles}>
        {ACTIVITY_KINDS.map((k) => {
          const Icon = TILE[k].icon;
          return (
            <Pressable
              key={k}
              style={styles.tile}
              onPress={() => router.push({ pathname: '/messages/activity/[kind]', params: { kind: k } })}
              accessibilityRole="link"
              accessibilityLabel={t(`messages.${k}`)}
            >
              <View style={[styles.tileIcon, { backgroundColor: withAlpha(TILE[k].color, 0.15) }]}>
                <Icon size={26} color={TILE[k].color} />
                {news[k] ? (
                  <View style={[styles.count, { backgroundColor: colors.bad, borderColor: colors.background }]}>
                    <AppText variant="tiny" style={styles.white}>
                      {news[k] > 99 ? '99+' : news[k]}
                    </AppText>
                  </View>
                ) : null}
              </View>
              <AppText variant="caption">{t(`messages.${k}`)}</AppText>
            </Pressable>
          );
        })}
      </View>
      {error && !threads ? <ErrorView message={error} onRetry={load} /> : null}
      {!threads && !error ? <LoadingView /> : null}
      {threads && !threads.length ? (
        <AppText tone="secondary" style={styles.empty}>
          {t('messages.empty')}
        </AppText>
      ) : null}
      {threads?.map((th) => (
        <Pressable
          key={th.with.handle}
          style={styles.row}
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
                <View style={[styles.unread, { backgroundColor: colors.bad }]}>
                  <AppText variant="tiny" style={styles.white}>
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
  empty: { textAlign: 'center', marginTop: 40, fontSize: 14, paddingHorizontal: 20 },
  tiles: {
    flexDirection: 'row',
    paddingTop: 18,
    paddingHorizontal: 8,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#29403C',
    marginHorizontal: -Spacing.md,
  },
  tile: { flex: 1, alignItems: 'center', gap: 8 },
  tileIcon: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  count: {
    position: 'absolute',
    top: -6,
    right: -8,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  white: { color: '#fff' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  unread: { minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
});
