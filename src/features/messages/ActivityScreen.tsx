import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { serverUrl } from '@/services/api/client';
import { messagesApi, type Activity, type ActivityKind } from '@/services/api/messages';
import { Avatar } from '../people/Avatar';
import { FollowButton } from '../people/FollowButton';
import { Nothing, rowStyles } from '../people/PeopleListScreen';
import { when } from './when';

/** Who liked my posts, who followed me, who commented: newest first, the new ones marked. */
export function ActivityScreen() {
  const { kind: raw } = useLocalSearchParams<{ kind: string }>();
  const kind: ActivityKind = raw === 'followers' || raw === 'comments' ? raw : 'likes';
  const { t } = useTranslation();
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
    <Screen header={<NavHeader line title={t(`messages.${kind}`)} />} onRefresh={load} contentStyle={rowStyles.rows}>
      {error && !items ? <ErrorView message={error} onRetry={load} /> : null}
      {!items && !error ? <LoadingView /> : null}
      {items && !items.length ? <Nothing text={t(`messages.none.${kind}`)} /> : null}
      {items?.map((it, i) => (
        <Pressable
          key={`${it.who.handle}-${it.at}-${i}`}
          style={rowStyles.row}
          onPress={() => (it.post ? router.push({ pathname: '/post/[id]', params: { id: it.post } }) : person(it.who.handle))}
          accessibilityRole="link"
        >
          <Pressable onPress={() => person(it.who.handle)} accessibilityRole="link" accessibilityLabel={it.who.name}>
            <Avatar name={it.who.name} url={it.who.avatar} size={44} />
          </Pressable>
          <View style={rowStyles.words}>
            <AppText numberOfLines={1} style={rowStyles.name}>
              {it.who.name}
            </AppText>
            <AppText tone={it.new ? 'default' : 'secondary'} style={rowStyles.line}>
              {t(`messages.did.${kind}`)} · {when(it.at)}
            </AppText>
            {it.words ? (
              <AppText numberOfLines={2} style={styles.said}>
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
  said: { fontSize: 14, lineHeight: 20, marginTop: 2 },
  cover: { width: 46, height: 46, borderRadius: 8 },
});
