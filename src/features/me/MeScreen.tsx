import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { BookOpen, MessageCircle, Settings, Sparkles } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { messagesApi } from '@/services/api/messages';
import { useMyPosts, useMyProfile } from '@/services/queries';
import { useTheme } from '@/theme';
import { useQueryClient } from '@tanstack/react-query';
import { ProfileButton, ProfileHead } from '../people/ProfileHead';
import { CollectionTiles } from './CollectionTiles';

/** Me: my profile, posts, messages and collection. Everything to set is behind the two rows at the bottom. */
export function MeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [unread, setUnread] = useState(0);
  const { data: me } = useMyProfile();
  const { data: myPosts } = useMyPosts();
  const publicPosts = (myPosts ?? []).filter((x) => x.visibility === 'public').length;

  const load = useCallback(() => {
    // The profile, post count and collection tiles show the cache at once; each visit refreshes them behind.
    void queryClient.invalidateQueries({ queryKey: ['people', 'me'] });
    void queryClient.invalidateQueries({ queryKey: ['posts', 'mine'] });
    void queryClient.invalidateQueries({ queryKey: ['collection'] });
    void queryClient.invalidateQueries({ queryKey: ['gear'] });
    messagesApi.unread().then(setUnread, () => undefined);
  }, [queryClient]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen tabBarSpace onRefresh={load}>
      {me ? (
        <ProfileHead
          p={me}
          actions={
            <>
              <ProfileButton label={t('people.editProfile')} onPress={() => router.push('/me/edit')} />
              <ProfileButton label={t('me.myPage')} onPress={() => router.push({ pathname: '/user/[id]', params: { id: me.handle } })} />
            </>
          }
        />
      ) : null}
      <RowGroup>
        <RowItem
          icon={<BookOpen size={18} color={colors.accentText} />}
          title={t('me.myPosts')}
          subtitle={t('me.myPostsSub', { count: publicPosts })}
          onPress={() => router.push('/me/posts')}
        />
        <RowItem
          icon={<MessageCircle size={18} color={colors.accentText} />}
          title={t('messages.title')}
          subtitle={t('me.messagesSub')}
          onPress={() => router.push('/messages')}
          right={unread ? <View style={[styles.dot, { backgroundColor: colors.bad }]} /> : undefined}
        />
      </RowGroup>

      <SectionTitle title={t('me.collection')} />
      <CollectionTiles />

      <RowGroup>
        <RowItem
          icon={<Sparkles size={18} color={colors.text} />}
          title={t('settings.echo.title')}
          subtitle={t('settings.echo.sub')}
          onPress={() => router.push('/settings/echo')}
        />
        <RowItem
          icon={<Settings size={18} color={colors.text} />}
          title={t('settings.title')}
          subtitle={t('me.settingsSub')}
          onPress={() => router.push('/settings')}
        />
      </RowGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dot: { width: 9, height: 9, borderRadius: 5 },
});
