import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { peopleApi, type PersonCard } from '@/services/api/people';
import { Avatar } from './Avatar';
import { FollowButton } from './FollowButton';

/** Someone's followers, or the people they follow. */
export function PeopleListScreen() {
  const { id, side, name } = useLocalSearchParams<{ id: string; side: 'followers' | 'following'; name?: string }>();
  const { t } = useTranslation();
  const [people, setPeople] = useState<PersonCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const which = side === 'following' ? 'following' : 'followers';

  const load = useCallback(() => {
    peopleApi.list(id, which).then(
      (items) => {
        setPeople(items);
        setError(null);
      },
      (err: Error) => setError(err.message),
    );
  }, [id, which]);
  useFocusEffect(load);

  return (
    <Screen
      header={<NavHeader line title={[name, t(which === 'following' ? 'people.followingCount' : 'people.followers')].filter(Boolean).join(' · ')} />}
      onRefresh={load}
      contentStyle={styles.rows}
    >
      {error && !people ? <ErrorView message={error} onRetry={load} /> : null}
      {!people && !error ? <LoadingView /> : null}
      {people && !people.length ? <Nothing text={t(which === 'following' ? 'people.nobodyFollowed' : 'people.nobodyFollows')} /> : null}
      {people?.map((c) => (
        <PersonRow key={c.handle} c={c} />
      ))}
    </Screen>
  );
}

function PersonRow({ c }: { c: PersonCard }) {
  const { t } = useTranslation();
  return (
    <Pressable style={styles.row} onPress={() => router.push({ pathname: '/user/[id]', params: { id: c.handle } })} accessibilityRole="link">
      <Avatar name={c.name} url={c.avatar} size={44} />
      <View style={styles.words}>
        <AppText numberOfLines={1} style={styles.name}>
          {c.me ? t('people.meNamed', { name: c.name }) : c.name}
        </AppText>
        {c.bio ? (
          <AppText tone="secondary" numberOfLines={1} style={styles.line}>
            {c.bio}
          </AppText>
        ) : null}
      </View>
      {c.me ? null : <FollowButton handle={c.handle} followed={c.followed} />}
    </Pressable>
  );
}

/** A list with nothing in it: one quiet line (.pf-empty). */
export function Nothing({ text }: { text: string }) {
  return (
    <AppText tone="secondary" style={styles.nothing}>
      {text}
    </AppText>
  );
}

/** The rows of people and conversations (.pf-row), shared by the lists of Messages. */
export const rowStyles = StyleSheet.create({
  rows: { paddingHorizontal: 8, paddingTop: 6, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 8, borderRadius: 12 },
  words: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: 15, lineHeight: 22, fontWeight: '700' },
  line: { fontSize: 12.5, lineHeight: 19 },
  nothing: { textAlign: 'center', paddingVertical: 40, paddingHorizontal: 20, fontSize: 14, lineHeight: 22 },
});
const styles = rowStyles;
