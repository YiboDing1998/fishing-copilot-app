import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import { ChevronLeft, Forward } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { serverUrl } from '@/services/api/client';
import { peopleApi, type Profile } from '@/services/api/people';
import { postsApi } from '@/services/api/posts';
import { Backdrop, useTheme, withAlpha } from '@/theme';
import { ComingSoon } from '../community/ComingSoon';
import { PostGrid } from '../community/PostGrid';
import { COMMUNITY_OPEN } from '../community/open';
import { FollowButton } from './FollowButton';
import { CoverFill, ProfileButton, ProfileHead } from './ProfileHead';

/** An angler's page as in the web app: full-width cover with Back and Share, who they are, their public posts. */
export function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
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

  if (p && !p.me && !COMMUNITY_OPEN) return <ComingSoon />;

  const share = () => p && void Share.share({ message: `${p.name}\n${serverUrl(`/#/u/${p.handle}`)}` });
  const back = () => (router.canGoBack() ? router.back() : router.replace('/community'));

  return (
    <Backdrop style={[styles.root]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => void load()} tintColor={colors.accent} />}
      >
        <View style={[styles.cover, { height: 190 + insets.top }]}>
          {p ? <CoverFill p={p} /> : null}
          <LinearGradient
            colors={['rgba(0,0,0,0.35)', withAlpha(colors.background, 0), withAlpha(colors.background, 0.9)]}
            locations={[0, 0.4, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.top, { top: insets.top + 10 }]}>
            <Round label={t('common.back')} onPress={back}>
              <ChevronLeft size={22} color="#fff" />
            </Round>
            {p && COMMUNITY_OPEN ? (
              <Round label={t('people.share')} onPress={share}>
                <Forward size={18} color="#fff" />
              </Round>
            ) : null}
          </View>
        </View>
        {!p && error ? <ErrorView message={error} onRetry={() => void load()} /> : null}
        {!p && !error ? <LoadingView /> : null}
        {p ? (
          <>
            <ProfileHead
              variant="page"
              p={p}
              actions={
                p.me ? (
                  <ProfileButton label={t('people.editProfile')} onPress={() => router.push('/me/edit')} />
                ) : (
                  <>
                    <FollowButton
                      wide
                      handle={p.handle}
                      followed={p.followed}
                      onChange={(r) => setP({ ...p, followed: r.following, followers: r.followers })}
                    />
                    {!p.official ? (
                      <ProfileButton label={t('people.message')} onPress={() => router.push({ pathname: '/messages/[id]', params: { id: p.handle } })} />
                    ) : null}
                  </>
                )
              }
            />
            <View style={[styles.tabs, { borderBottomColor: colors.border }]}>
              <View style={styles.tab}>
                <AppText style={styles.tabText}>{t('people.postsTab', { n: p.posts.length || '' }).trim()}</AppText>
                <View style={[styles.underline, { backgroundColor: colors.accent }]} />
              </View>
            </View>
            <View style={styles.posts}>
              {p.posts.length ? (
                <PostGrid posts={p.posts} />
              ) : (
                <AppText tone="secondary" style={styles.empty}>
                  {t('people.noPosts')}
                </AppText>
              )}
            </View>
          </>
        ) : null}
      </ScrollView>
    </Backdrop>
  );
}

function Round({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.round}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  cover: { position: 'relative' },
  top: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  tabs: { marginHorizontal: 16, marginTop: 14, borderBottomWidth: 1 },
  tab: { alignSelf: 'flex-start', paddingTop: 8 },
  tabText: { fontSize: 16, lineHeight: 24, paddingBottom: 6, fontWeight: '700' },
  underline: { height: 3, width: 24, borderRadius: 2, alignSelf: 'center', marginBottom: -1 },
  posts: { paddingHorizontal: 16, paddingTop: 10 },
  empty: { textAlign: 'center', marginTop: 40, paddingHorizontal: 20, fontSize: 14, lineHeight: 22 },
});
