import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { serverUrl } from '@/services/api/client';
import { messagesApi, type Activity, type ActivityKind } from '@/services/api/messages';
import { Radius, Spacing, useTheme } from '@/theme';
import { Avatar } from '../people/Avatar';
import { FollowButton } from '../people/FollowButton';
import { when } from './when';

/** Who liked my posts or my comments, who followed me, who commented or replied to me: newest first, the new ones marked. */
export function ActivityScreen() {
  const { kind: raw } = useLocalSearchParams<{ kind: string }>();
  const kind: ActivityKind = raw === 'followers' || raw === 'comments' ? raw : 'likes';
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [items, setItems] = useState<Activity[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    messagesApi.activity(kind).then(
      (list) => {
        setItems(list);
        setError(null);
      },
      (err: Error) => setError(err.message),
    );
  }, [kind]);
  useFocusEffect(load);

  const person = (handle: string) => router.push({ pathname: '/user/[id]', params: { id: handle } });
  return (
    <Screen header={<NavHeader title={t(`messages.${kind}`)} />} onRefresh={load}>
      {error && !items ? <ErrorView message={error} onRetry={load} /> : null}
      {!items && !error ? <LoadingView /> : null}
      {items && !items.length ? <EmptyView title={t(`messages.none.${kind}`)} /> : null}
      {items?.map((it, i) => (
        <Pressable
          key={`${it.who.handle}-${it.at}-${i}`}
          style={[styles.row, { backgroundColor: it.new ? colors.accentSoft : colors.surface }]}
          onPress={() => (it.post ? router.push({ pathname: '/post/[id]', params: { id: it.post } }) : person(it.who.handle))}
          accessibilityRole="link"
        >
          <Pressable onPress={() => person(it.who.handle)} accessibilityRole="link" accessibilityLabel={it.who.name}>
            <Avatar name={it.who.name} url={it.who.avatar} size={44} />
          </Pressable>
          <View style={styles.flex}>
            <AppText variant="body" numberOfLines={1}>
              {it.who.name}
            </AppText>
            <AppText variant="small" tone="secondary">
              {t(it.on === 'comment' ? `messages.didComment.${kind}` : `messages.did.${kind}`)} · {when(it.at)}
            </AppText>
            {it.words ? (
              <AppText variant="caption" numberOfLines={2}>
                {it.words}
              </AppText>
            ) : null}
          </View>
          {kind === 'followers' && !it.who.me ? (
            <FollowButton handle={it.who.handle} followed={it.who.followed} />
          ) : it.cover ? (
            <Image source={serverUrl(it.cover)} style={styles.cover} contentFit="cover" />
          ) : null}
        </Pressable>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm + 2, borderRadius: Radius.xl - 2, padding: 10, paddingRight: 12 },
  flex: { flex: 1, gap: 2 },
  cover: { width: 48, height: 48, borderRadius: Radius.md - 2 },
});
