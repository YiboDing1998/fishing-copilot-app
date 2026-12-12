import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { Post } from '@/services/api/posts';
import { Spacing } from '@/theme';
import { PostCard, waterfall } from './PostCard';

/** Posts as a two-column waterfall, the width of the screen less the page padding. */
export function PostGrid({ posts }: { posts: Post[] }) {
  const { width } = useWindowDimensions();
  const w = (width - Spacing.md * 2 - Spacing.sm) / 2;
  const [left, right] = waterfall(posts);
  return (
    <View style={styles.grid}>
      <View>
        {left.map((p) => (
          <PostCard key={p.id} post={p} width={w} />
        ))}
      </View>
      <View>
        {right.map((p) => (
          <PostCard key={p.id} post={p} width={w} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ grid: { flexDirection: 'row', justifyContent: 'space-between' } });
