import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Heart, MessageCircle, UserRound } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { ACTIVITY_KINDS, messagesApi, type ActivityKind } from '@/services/api/messages';
import { useRefreshOnFocus } from '@/services/queries';
import { useTheme, withAlpha } from '@/theme';
import { Avatar } from '../people/Avatar';
import { Nothing, rowStyles } from '../people/PeopleListScreen';
import { when } from './when';

const TILE: Record<ActivityKind, { icon: typeof Heart; color: string }> = {
  likes: { icon: Heart, color: '#EF5B5F' },
  followers: { icon: UserRound, color: '#4A90E2' },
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
      header={<NavHeader line title={t('messages.title')} />}
      contentStyle={styles.page}
      onRefresh={() => {
        load();
        void refetch();
      }}
    >
      <View style={[styles.tiles, { borderBottomColor: colors.border }]}>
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
                  <View style={styles.count}>
                    <AppText style={styles.badgeText}>{news[k] > 99 ? '99+' : news[k]}</AppText>
                  </View>
                ) : null}
              </View>
              <AppText style={styles.tileText}>{t(`messages.${k}`)}</AppText>
            </Pressable>
          );
        })}
      </View>
      {error && !threads ? <ErrorView message={error} onRetry={load} /> : null}
      {!threads && !error ? <LoadingView /> : null}
      {threads && !threads.length ? <Nothing text={t('messages.empty')} /> : null}
      {threads?.map((th) => (
        <Pressable
          key={th.with.handle}
          style={rowStyles.row}
          onPress={() => router.push({ pathname: '/messages/[id]', params: { id: th.with.handle } })}
          accessibilityRole="link"
        >
          <Avatar name={th.with.name} url={th.with.avatar} size={46} />
          <View style={rowStyles.words}>
            <AppText numberOfLines={1} style={rowStyles.name}>
              {th.with.name}
            </AppText>
            <AppText tone={th.unread ? 'default' : 'secondary'} numberOfLines={1} style={rowStyles.line}>
              {(th.last_mine ? t('messages.me') : '') + th.last}
            </AppText>
          </View>
          <View style={styles.side}>
            <AppText tone="secondary" style={styles.when}>
              {when(th.updated)}
            </AppText>
            {th.unread ? (
              <View style={styles.unread}>
                <AppText style={styles.badgeText}>{th.unread}</AppText>
              </View>
            ) : null}
          </View>
        </Pressable>
      ))}
    </Screen>
  );
}

const BADGE = '#EF5B5F';

const styles = StyleSheet.create({
  page: { paddingTop: 0, paddingHorizontal: 8, gap: 0 },
  tiles: { flexDirection: 'row', paddingTop: 18, paddingHorizontal: 8, paddingBottom: 14, borderBottomWidth: 1, marginHorizontal: -8, marginBottom: 6 },
  tile: { flex: 1, alignItems: 'center', gap: 8 },
  tileIcon: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontSize: 13.5, lineHeight: 21 },
  count: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    backgroundColor: BADGE,
  },
  badgeText: { color: '#fff', fontSize: 10.5, lineHeight: 14, fontWeight: '700' },
  side: { alignItems: 'flex-end', gap: 5 },
  when: { fontSize: 12, lineHeight: 18 },
  unread: { minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, backgroundColor: BADGE },
});
