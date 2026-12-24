import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { Post } from '@/services/api/posts';
import { useTheme } from '@/theme';
import { methodLabel } from '../log/methods';
import { TAG } from './CatchTag';
import { PostWords } from './PostWords';
import { dayLabel, nice, postNumbers, postTitle } from './post-text';

/** What the words of a post are drawn from; a catch not saved yet has no id. */
export type PostTextData = Pick<
  Post,
  | 'species'
  | 'count'
  | 'note'
  | 'method'
  | 'rig'
  | 'conditions'
  | 'fished_on'
  | 'caught_at'
  | 'county'
  | 'state'
  | 'water'
  | 'length_in'
  | 'weight_lb'
  | 'approximate'
> & { id?: string };

/**
 * Title, note, rig, numbers, tags, size and when (the web app's posts.js postText): the post page and the last step of
 * logging a catch draw the same thing (owner 12/22).
 */
export function PostText({ post }: { post: PostTextData }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const nums = postNumbers(post);
  const lure = post.method?.split(':')[1] ? methodLabel(post.method).split(' · ').pop() : '';
  const tags = [post.species && nice(post.species), lure, post.water, post.state].filter(Boolean).map((s) => `#${(s as string).replace(/\s+/g, '')}`);
  const sized = [post.length_in && `${post.length_in} in`, post.weight_lb && `${post.weight_lb} lb`].filter(Boolean).join(' · ');
  const hour = post.caught_at && post.caught_at.length > 10 ? post.caught_at.slice(11, 16) : '';
  const place = [post.county && (t('posts.county', { county: post.county }) as string), post.state].filter(Boolean).join(', ');
  const meta = [dayLabel(post.fished_on) + (hour ? ` ${hour}` : ''), place, post.approximate ? t('posts.approximate') : '']
    .filter(Boolean)
    .join(t('posts.comma'));
  return (
    <>
      <AppText style={styles.title}>{postTitle(post)}</AppText>
      {post.note ? <PostWords post={post} part="note" style={styles.note} /> : null}
      {post.method || post.rig ? (
        <View style={[styles.rig, { backgroundColor: colors.surface }]}>
          <AppText tone="secondary" style={styles.small}>
            {t('posts.caughtOn')}
          </AppText>
          {post.method ? <AppText style={styles.rigHow}>{methodLabel(post.method)}</AppText> : null}
          {post.rig ? <PostWords post={post} part="rig" style={styles.rigText} /> : null}
        </View>
      ) : null}
      {nums.length ? <Numbers nums={nums} /> : null}
      {tags.length ? (
        <View style={styles.tags}>
          {tags.map((x) => (
            <AppText key={x} style={styles.hash}>
              {x}
            </AppText>
          ))}
        </View>
      ) : null}
      {sized ? <AppText style={styles.size}>📏 {sized}</AppText> : null}
      <AppText tone="secondary" style={styles.meta}>
        {meta}
      </AppText>
    </>
  );
}

/** The weather and water numbers in a row that wraps (.pt-data). */
export function Numbers({ nums }: { nums: [string, string][] }) {
  return (
    <View style={styles.nums}>
      {nums.map(([label, value]) => (
        <View key={label}>
          <AppText tone="secondary" style={styles.small}>
            {label}
          </AppText>
          <AppText style={styles.numValue}>{value}</AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 19, fontWeight: '700', lineHeight: 26 },
  note: { fontSize: 15.5, lineHeight: 26 },
  small: { fontSize: 11.5, lineHeight: 17 },
  rig: { borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, gap: 2 },
  rigHow: { fontSize: 15, lineHeight: 22, fontWeight: '700', color: TAG },
  rigText: { fontSize: 14, lineHeight: 21 },
  nums: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 18 },
  numValue: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hash: { color: '#8FC7FF', fontSize: 14, lineHeight: 21 },
  size: { fontSize: 14, lineHeight: 21, fontWeight: '600' },
  meta: { fontSize: 12.5, lineHeight: 18 },
});
