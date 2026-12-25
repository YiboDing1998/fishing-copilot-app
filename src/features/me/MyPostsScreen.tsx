import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { useLikedPosts, useMyPosts, useRefreshOnFocus, useSavedPosts } from '@/services/queries';
import { Spacing } from '@/theme';
import { PostGrid } from '../community/PostGrid';

const SIDES = ['mine', 'saved', 'liked'] as const;

/** My posts (public and private, newest first), the posts I saved and the posts I liked. Saved and liked are only ever shown to me. */
export function MyPostsScreen() {
  const { t } = useTranslation();
  const [side, setSide] = useState<(typeof SIDES)[number]>('mine');
  const lists = { mine: useMyPosts(), saved: useSavedPosts(), liked: useLikedPosts() };
  const { data: posts, error: failed, refetch } = lists[side];
  const error = failed?.message;
  const load = () => void refetch();
  useRefreshOnFocus(refetch);
  return (
    <Screen header={<NavHeader title={t('me.myPosts')} right={<Button small label={t('log.short')} onPress={() => router.push('/log')} />} />} onRefresh={load}>
      <View style={styles.sides}>
        {SIDES.map((k) => (
          <Chip key={k} label={t(`me.postsSide.${k}`)} selected={side === k} onPress={() => setSide(k)} />
        ))}
      </View>
      {error && !posts ? <ErrorView message={error} onRetry={load} /> : null}
      {!posts && !error ? <LoadingView /> : null}
      {posts && !posts.length ? <EmptyView title={t(`me.postsNone.${side}.title`)} text={t(`me.postsNone.${side}.text`)} /> : null}
      {posts?.length ? <PostGrid posts={posts} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sides: { flexDirection: 'row', gap: Spacing.sm },
});
