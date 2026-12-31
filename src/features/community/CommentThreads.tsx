import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Heart, MoreHorizontal } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { Comment } from '@/services/api/posts';
import { Block, Fonts, Radius, Spacing, useTheme } from '@/theme';
import { Avatar } from '../people/Avatar';
import { toThreads, type CommentThread } from './comment-threads';

type Actions = {
  onReply: (c: Comment) => void;
  onLike: (c: Comment) => void;
  onDelete: (c: Comment) => void;
  /** Report or block: offered on other anglers' comments. */
  onMore: (c: Comment) => void;
};

// A long exchange under one comment starts folded to its first replies.
const FOLDED = 3;

/**
 * A post's comments: each first-level comment with its replies under it. `openThread` is the first-level comment whose
 * replies show unfolded (the one my reply just went under).
 */
export function CommentThreads({ comments, openThread, ...actions }: { comments: Comment[]; openThread?: string } & Actions) {
  const threads = useMemo(() => toThreads(comments), [comments]);
  return (
    <>
      {threads.map((thread) => (
        <Thread key={thread.root.id} thread={thread} unfolded={thread.root.id === openThread} {...actions} />
      ))}
    </>
  );
}

function Thread({ thread, unfolded, ...actions }: { thread: CommentThread; unfolded: boolean } & Actions) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const replies = open || unfolded ? thread.replies : thread.replies.slice(0, FOLDED);
  const folded = thread.replies.length - replies.length;
  return (
    <View style={styles.thread}>
      <Row c={thread.root} {...actions} />
      {replies.length ? (
        <View style={styles.replies}>
          {replies.map((r) => (
            <Row key={r.id} c={r} reply {...actions} />
          ))}
          {folded > 0 ? (
            <Pressable onPress={() => setOpen(true)} hitSlop={6} accessibilityRole="button">
              <AppText variant="caption" tone="accent" style={styles.strong}>
                {t('posts.moreReplies', { count: folded })}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Row({ c, reply, onReply, onLike, onDelete, onMore }: { c: Comment; reply?: boolean } & Actions) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const person = (handle: string) => handle && router.push({ pathname: '/user/[id]', params: { id: handle } });
  return (
    <View style={styles.comment}>
      <Pressable onPress={() => person(c.author_handle)} accessibilityRole="link" accessibilityLabel={c.author}>
        <Avatar name={c.author} url={c.author_avatar} size={reply ? 24 : 30} />
      </Pressable>
      <View style={styles.flex}>
        <View style={styles.row}>
          <AppText variant="caption" tone="secondary" numberOfLines={1} style={[styles.strong, styles.shrink]}>
            {c.mine ? t('posts.me') : c.author}
          </AppText>
          {c.by_owner ? (
            <View style={[styles.op, { backgroundColor: colors.accent }]}>
              <AppText variant="tiny" tone="onAccent">
                {t('posts.author')}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="bodyRegular">
          {c.reply_to ? (
            <AppText variant="bodyRegular" tone="secondary" onPress={() => person(c.reply_to?.handle ?? '')}>
              {t('posts.replyTo', { name: c.reply_to.name })}
            </AppText>
          ) : null}
          {c.body}
        </AppText>
        <View style={styles.row}>
          <AppText variant="tiny" tone="secondary">
            {new Date(c.created * 1000).toLocaleDateString(t('common.locale'), { month: 'short', day: 'numeric' })}
          </AppText>
          <Pressable onPress={() => onReply(c)} hitSlop={6} accessibilityRole="button">
            <AppText variant="tiny" tone="secondary">
              {t('posts.reply')}
            </AppText>
          </Pressable>
          {c.can_delete ? (
            <Pressable onPress={() => onDelete(c)} hitSlop={6} accessibilityRole="button">
              <AppText variant="tiny" tone="secondary">
                {t('posts.delete')}
              </AppText>
            </Pressable>
          ) : null}
          {!c.mine ? (
            <Pressable onPress={() => onMore(c)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('posts.more')}>
              <MoreHorizontal size={15} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>
      </View>
      <Pressable
        onPress={() => onLike(c)}
        hitSlop={8}
        style={styles.like}
        accessibilityRole="button"
        accessibilityLabel={t('posts.like')}
        accessibilityState={{ selected: c.liked }}
      >
        <Heart size={16} color={colors.textSecondary} fill={c.liked ? Block.coral : 'transparent'} />
        <AppText variant="tiny" tone="secondary">
          {c.likes || ' '}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  thread: { gap: Spacing.sm + 4 },
  // Replies step in under the comment, level with its text.
  replies: { marginLeft: 40, gap: Spacing.sm + 4 },
  comment: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1, gap: 3 },
  shrink: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  op: { borderRadius: Radius.xs, paddingHorizontal: 6, paddingVertical: 2 },
  strong: { fontFamily: Fonts.bold },
  like: { alignItems: 'center', gap: 1, minWidth: 22, paddingTop: 2 },
});
