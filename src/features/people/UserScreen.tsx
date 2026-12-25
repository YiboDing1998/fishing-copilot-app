import React, { useCallback, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { MoreHorizontal, Share2 } from 'lucide-react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { EmptyView, ErrorView, LoadingView } from '@/components/ui/state-views';
import { ToolButton } from '@/components/ui/tool-button';
import { ApiError, serverUrl } from '@/services/api/client';
import { peopleApi, type Profile } from '@/services/api/people';
import { postsApi } from '@/services/api/posts';
import { Spacing, useTheme } from '@/theme';
import { showMenu } from '../community/menu';
import { PostGrid } from '../community/PostGrid';
import { ReportSheet } from '../community/ReportSheet';
import { blockPerson, unblockPerson } from './block';
import { FollowButton } from './FollowButton';
import { ProfileButton, ProfileHead } from './ProfileHead';

/**
 * An angler's page: who they are, Follow / Message (or Edit for me), their public posts; Report and Block under ⋯.
 * Someone I blocked shows only their name and Unblock; someone who blocked me, or is gone, shows as not found.
 */
export function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [reporting, setReporting] = useState(false);

  const load = useCallback(async () => {
    try {
      const profile = await peopleApi.get(id);
      // On my own page the posts are mine with the private ones too (as on the web app's My page).
      if (profile.me) profile.posts = await postsApi.mine().catch(() => profile.posts);
      setP(profile);
      setError(null);
      setMissing(false);
    } catch (err) {
      // The server answers 404 for an angler who is gone and for one who blocked me, in the same words.
      if (err instanceof ApiError && err.status === 404) {
        setP(null);
        setMissing(true);
      }
      setError((err as Error).message);
    }
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const share = () => p && void Share.share({ message: `${p.name}\n${serverUrl(`/#/u/${p.handle}`)}` });
  const more = () =>
    p &&
    showMenu([
      { label: t('posts.report'), danger: true, go: () => setReporting(true) },
      p.blocked
        ? { label: t('people.unblock'), go: () => unblockPerson(p, () => void load()) }
        : { label: t('people.blockName', { name: p.name }), danger: true, go: () => blockPerson(p, () => void load()) },
    ]);

  return (
    <Screen
      header={<NavHeader title={p?.name ?? ''} right={p ? <ProfileTools onShare={share} onMore={p.me || p.official ? undefined : more} /> : undefined} />}
      onRefresh={() => void load()}
    >
      {missing ? <EmptyView title={t('people.notFoundTitle')} text={t('people.notFoundText')} /> : null}
      {!p && error && !missing ? <ErrorView message={error} onRetry={() => void load()} /> : null}
      {!p && !error ? <LoadingView /> : null}
      {p?.blocked ? (
        <EmptyView
          title={t('people.blockedTitle', { name: p.name })}
          text={t('people.blockedText')}
          action={<Button small variant="secondary" label={t('people.unblock')} onPress={() => unblockPerson(p, () => void load())} />}
        />
      ) : null}
      {p && !p.blocked ? (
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
      <ReportSheet
        target={reporting && p ? { kind: 'user', id: p.handle, who: p.blocked ? undefined : p } : null}
        onClose={() => setReporting(false)}
        onBlocked={() => void load()}
      />
    </Screen>
  );
}

/** Share, and for another angler's page the ⋯ menu (Report, Block or Unblock). */
function ProfileTools({ onShare, onMore }: { onShare: () => void; onMore?: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.tools}>
      <ToolButton label={t('posts.share')} onPress={onShare}>
        <Share2 size={20} color={colors.text} />
      </ToolButton>
      {onMore ? (
        <ToolButton label={t('posts.more')} onPress={onMore}>
          <MoreHorizontal size={20} color={colors.text} />
        </ToolButton>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tools: { flexDirection: 'row', gap: Spacing.sm },
});
