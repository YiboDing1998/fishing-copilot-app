import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { LimeButton } from '@/components/ui/lime-button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { useMyPosts, useRefreshOnFocus } from '@/services/queries';
import { PostGrid } from '../community/PostGrid';

/** My posts: public and private, newest first. */
export function MyPostsScreen() {
  const { t } = useTranslation();
  const { data: posts, error: failed, refetch } = useMyPosts();
  const error = failed?.message;
  const load = () => void refetch();
  useRefreshOnFocus(refetch);
  return (
    <Screen header={<NavHeader line title={t('me.myPosts')} />} onRefresh={load} contentStyle={styles.page}>
      <View style={styles.head}>
        <AppText tone="secondary" style={styles.count}>
          {posts?.length ? t('me.postsTotal', { count: posts.length }) : ''}
        </AppText>
        <LimeButton label={t('me.logCatch')} onPress={() => router.push('/log')} />
      </View>
      {error && !posts ? <ErrorView message={error} onRetry={load} /> : null}
      {!posts && !error ? <LoadingView /> : null}
      {posts && !posts.length ? <EmptyView title={t('me.noPostsTitle')} text={t('me.noPostsText')} /> : null}
      {posts?.length ? <PostGrid posts={posts} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 12, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { fontSize: 13 },
});
