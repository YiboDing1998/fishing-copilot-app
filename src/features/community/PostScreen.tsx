import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Heart, MessageCircle } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Badge } from '@/components/ui/badge';
import { NavHeader } from '@/components/ui/nav-header';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { communityApi, type Comment, type Post } from '@/services/api/community';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Spacing, useTheme } from '@/theme';
import { daysAgo } from '@/utils/dates';
import { cmToIn } from '../collection/catch-form';

function CommentRow({ c, depth = 0 }: { c: Comment; depth?: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.comment, { marginLeft: depth * 28, borderTopColor: colors.divider }]}>
      <AppText variant="caption" tone="secondary">
        {c.author?.display_name ?? t('community.removed')}
        {c.reply_to ? ` › ${c.reply_to.display_name}` : ''}
      </AppText>
      <AppText>{c.status === 'published' ? c.body : t('community.removed')}</AppText>
      {c.replies_preview.map((r) => (
        <CommentRow key={r.id} c={r} depth={1} />
      ))}
    </View>
  );
}

/** A post: photos, title and text, its catches and water, counts and comments. */
export function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const inches = useResearchPrefs((s) => s.tempUnit === 'F');
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([communityApi.post(id), communityApi.comments(id).catch(() => ({ data: [] as Comment[] }))]);
      setPost(p);
      setComments(c.data);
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

  const photos = (post?.media ?? []).filter((m) => m.urls?.feed || m.urls?.full);
  const when = post?.published_at ? daysAgo(Date.parse(post.published_at) / 1000) : null;

  return (
    <Screen header={<NavHeader title={post?.author.display_name ?? t('community.post')} subtitle={post ? `@${post.author.handle}` : undefined} />} onRefresh={load} contentStyle={styles.content}>
      {error && !post ? <ErrorView message={error} onRetry={load} /> : null}
      {!post && !error ? <LoadingView /> : null}
      {post ? (
        <>
          {photos.length ? (
            <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
              {photos.map((m) => (
                <Image
                  key={m.id}
                  source={m.urls?.feed ?? m.urls?.full}
                  style={{ width, height: width * Math.min(1.33, (m.height ?? 1) / (m.width ?? 1)) }}
                  contentFit="cover"
                />
              ))}
            </ScrollView>
          ) : null}
          <View style={styles.text}>
            {post.title ? <AppText variant="h2">{post.title}</AppText> : null}
            {post.body ? <AppText>{post.body}</AppText> : null}
            {post.hashtags.length ? (
              <AppText tone="accent">{post.hashtags.map((h) => `#${h}`).join(' ')}</AppText>
            ) : null}
            {post.catches.map((c) => (
              <View key={c.id} style={styles.row}>
                <Badge label={c.species.name} tone={c.is_big_fish ? 'go' : 'muted'} />
                {c.length_cm ? (
                  <AppText variant="small" tone="secondary">
                    {inches ? `${cmToIn(c.length_cm)}″` : `${c.length_cm} cm`}
                  </AppText>
                ) : null}
              </View>
            ))}
            {post.water ? (
              <AppText variant="small" tone="accent" onPress={() => router.push({ pathname: '/water/[id]', params: { id: post.water!.id } })}>
                📍 {post.water.name}
              </AppText>
            ) : null}
            <View style={styles.row}>
              <Heart size={16} color={colors.textSecondary} />
              <AppText variant="small" tone="secondary">
                {post.counts.likes}
              </AppText>
              <MessageCircle size={16} color={colors.textSecondary} />
              <AppText variant="small" tone="secondary">
                {post.counts.comments}
              </AppText>
              {when != null ? (
                <AppText variant="small" tone="secondary" style={styles.right}>
                  {when === 0 ? t('common.today') : t('common.daysAgo', { count: when })}
                </AppText>
              ) : null}
            </View>
            <SectionTitle title={t('community.comments', { count: post.counts.comments })} />
            {comments.length ? comments.map((c) => <CommentRow key={c.id} c={c} />) : <AppText tone="secondary">{t('community.noComments')}</AppText>}
            <AppText variant="small" tone="secondary">
              {t('community.readOnly')}
            </AppText>
          </View>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 0 },
  text: { paddingHorizontal: Spacing.md, gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  right: { marginLeft: 'auto' },
  comment: { gap: 2, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
});
