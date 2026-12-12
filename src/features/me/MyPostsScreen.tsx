import React, { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { postsApi, type Post } from '@/services/api/posts';
import { PostGrid } from '../community/PostGrid';

/** My posts: public and private, newest first. */
export function MyPostsScreen() {
  const { t } = useTranslation();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    postsApi.mine().then(
      (items) => {
        setPosts(items);
        setError(null);
      },
      (err: Error) => setError(err.message),
    );
  }, []);
  useFocusEffect(load);
  return (
    <Screen header={<NavHeader title={t('me.myPosts')} right={<Button small label={t('log.short')} onPress={() => router.push('/log')} />} />} onRefresh={load}>
      {error && !posts ? <ErrorView message={error} onRetry={load} /> : null}
      {!posts && !error ? <LoadingView /> : null}
      {posts && !posts.length ? <EmptyView title={t('me.noPostsTitle')} text={t('me.noPostsText')} /> : null}
      {posts?.length ? <PostGrid posts={posts} /> : null}
    </Screen>
  );
}
