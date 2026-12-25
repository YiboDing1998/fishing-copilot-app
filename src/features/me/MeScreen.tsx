import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { BookOpen, MessageCircle, Settings } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { ToolButton } from '@/components/ui/tool-button';
import { messagesApi } from '@/services/api/messages';
import { useMyPosts, useMyProfile } from '@/services/queries';
import { Block, useTheme } from '@/theme';
import { useQueryClient } from '@tanstack/react-query';
import { ProfileButton, ProfileHead } from '../people/ProfileHead';
import { CollectionTiles } from './CollectionTiles';

/**
 * Me: my profile, posts, messages and collection. Everything to set is behind the button at the top right of the
 * profile card, which is there before the profile is.
 */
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

  // On the profile card the button is a page-coloured tile like the row icons; alone on the page it is the white one.
  const settings = (onCard: boolean) => (
    <ToolButton
      label={t('settings.title')}
      onPress={() => router.push('/settings')}
      style={onCard ? { backgroundColor: colors.background } : undefined}
    >
      <Settings size={22} color={colors.text} />
    </ToolButton>
  );

  return (
    <Screen tabBarSpace onRefresh={load}>
      {me ? (
        <ProfileHead
          p={me}
          corner={settings(true)}
          actions={
            <>
              <ProfileButton label={t('people.editProfile')} onPress={() => router.push('/me/edit')} />
              <ProfileButton label={t('me.myPage')} onPress={() => router.push({ pathname: '/user/[id]', params: { id: me.handle } })} />
            </>
          }
        />
      ) : (
        <View style={styles.alone}>{settings(false)}</View>
      )}
      <RowGroup>
        <RowItem
          icon={<BookOpen size={19} color={colors.text} />}
          title={t('me.myPosts')}
          subtitle={t('me.myPostsSub', { count: publicPosts })}
          onPress={() => router.push('/me/posts')}
        />
        <RowItem
          icon={<MessageCircle size={19} color={colors.text} />}
          title={t('messages.title')}
          subtitle={t('me.messagesSub')}
          onPress={() => router.push('/messages')}
          right={unread ? <View style={styles.dot} /> : undefined}
        />
      </RowGroup>

      <SectionTitle title={t('me.collection')} />
      <CollectionTiles />
    </Screen>
  );
}

const styles = StyleSheet.create({
  alone: { alignItems: 'flex-end' },
  dot: { width: 11, height: 11, borderRadius: 6, backgroundColor: Block.coral },
});
