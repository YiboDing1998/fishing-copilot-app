import React, { useCallback, useState } from 'react';
import { Pressable, Share, StyleSheet } from 'react-native';
import { Share2 } from 'lucide-react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { serverUrl } from '@/services/api/client';
import { peopleApi, type Profile } from '@/services/api/people';
import { postsApi } from '@/services/api/posts';
import { useTheme } from '@/theme';
import { PostGrid } from '../community/PostGrid';
import { FollowButton } from './FollowButton';
import { ProfileButton, ProfileHead } from './ProfileHead';

/** An angler's page: who they are, Follow / Message (or Edit for me), their public posts. */
export function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const profile = await peopleApi.get(id);
      // On my own page the posts are mine with the private ones too (as on the web app's My page).
      if (profile.me) profile.posts = await postsApi.mine().catch(() => profile.posts);
      setP(profile);
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const share = () => p && void Share.share({ message: `${p.name}\n${serverUrl(`/#/u/${p.handle}`)}` });

  return (
    <Screen header={<NavHeader title={p?.name ?? ''} right={p ? <ProfileShare onPress={share} /> : undefined} />} onRefresh={() => void load()}>
      {!p && error ? <ErrorView message={error} onRetry={() => void load()} /> : null}
      {!p && !error ? <LoadingView /> : null}
      {p ? (
        <>
          <ProfileHead
            p={p}
            actions={
              p.me ? (
                <ProfileButton label={t('people.editProfile')} onPress={() => router.push('/me/edit')} />
              ) : (
                <>
                  <FollowButton wide handle={p.handle} followed={p.followed} onChange={(r) => setP({ ...p, followed: r.following, followers: r.followers })} />
                  {!p.official ? (
                    <ProfileButton label={t('people.message')} onPress={() => router.push({ pathname: '/messages/[id]', params: { id: p.handle } })} />
                  ) : null}
                </>
              )
            }
          />
          <AppText variant="h3">{t('people.posts', { count: p.posts.length })}</AppText>
          {p.posts.length ? (
            <PostGrid posts={p.posts} />
          ) : (
            <AppText variant="caption" tone="secondary">
              {t('people.noPosts')}
            </AppText>
          )}
        </>
      ) : null}
    </Screen>
  );
}

function ProfileShare({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('posts.share')} style={styles.share}>
      <Share2 size={20} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({ share: { padding: 8 } });
