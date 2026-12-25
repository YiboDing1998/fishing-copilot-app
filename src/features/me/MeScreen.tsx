import React, { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { BookOpen, MessageCircle, Settings } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { TOOL_BUTTON_SIZE, ToolButton } from '@/components/ui/tool-button';
import { messagesApi } from '@/services/api/messages';
import { useMyPosts, useMyProfile } from '@/services/queries';
import { Block, Spacing, useTheme } from '@/theme';
import { useQueryClient } from '@tanstack/react-query';
import { ProfileButton, ProfileHead } from '../people/ProfileHead';
import { CollectionTiles } from './CollectionTiles';

/** Me: my profile, posts, messages and collection. Everything to set is behind the button at the top right. */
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
      {/* Settings floats on the profile's cover. The box keeps the button's height, so it is there before the profile is. */}
      <View style={styles.top}>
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
        <ToolButton outlined label={t('settings.title')} onPress={() => router.push('/settings')} style={styles.settings}>
          <Settings size={22} color={colors.text} />
        </ToolButton>
      </View>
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

const EDGE = Spacing.sm + 4;

const styles = StyleSheet.create({
  top: { minHeight: TOOL_BUTTON_SIZE + EDGE * 2 },
  settings: { position: 'absolute', top: EDGE, right: EDGE },
  dot: { width: 11, height: 11, borderRadius: 6, backgroundColor: Block.coral },
});
