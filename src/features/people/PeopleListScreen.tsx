import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { peopleApi, type PersonCard } from '@/services/api/people';
import { Radius, Spacing, useTheme } from '@/theme';
import { Avatar } from './Avatar';
import { FollowButton } from './FollowButton';

/** Someone's followers, or the people they follow. */
export function PeopleListScreen() {
  const { id, side } = useLocalSearchParams<{ id: string; side: 'followers' | 'following' }>();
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
    <Screen header={<NavHeader title={t(which === 'following' ? 'people.followingCount' : 'people.followers')} />} onRefresh={load}>
      {error && !people ? <ErrorView message={error} onRetry={load} /> : null}
      {!people && !error ? <LoadingView /> : null}
      {people && !people.length ? <EmptyView title={t('people.nobody')} /> : null}
      {people?.map((c) => (
        <PersonRow key={c.handle} c={c} />
      ))}
    </Screen>
  );
}

export function PersonRow({ c, right }: { c: PersonCard; right?: React.ReactNode }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: colors.surface }]}>
      <Pressable style={styles.who} onPress={() => router.push({ pathname: '/user/[id]', params: { id: c.handle } })} accessibilityRole="link">
        <Avatar name={c.name} url={c.avatar} size={44} />
        <View style={styles.flex}>
          <AppText variant="body" numberOfLines={1}>
            {c.name}
            {c.official ? `  · ${t('people.official')}` : ''}
          </AppText>
          <AppText variant="small" tone="secondary" numberOfLines={1}>
            {c.bio || t('people.id', { handle: c.handle })}
          </AppText>
        </View>
      </Pressable>
      {right ?? (c.me ? null : <FollowButton handle={c.handle} followed={c.followed} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, padding: 10, paddingRight: 12, borderRadius: Radius.xl - 2 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  flex: { flex: 1 },
});
