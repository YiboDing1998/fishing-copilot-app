import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Heart, Layers } from 'lucide-react-native';
import { AppText } from '@/components/ui/app-text';
import type { PostCard } from '@/services/api/community';
import { Radius, Spacing, useTheme } from '@/theme';

/** A post in the two-column feed: cover at its own shape, title, author and likes. */
export function PostTile({ post, width, onPress }: { post: PostCard; width: number; onPress: () => void }) {
  const { colors } = useTheme();
  const ratio = post.cover ? Math.min(1.5, Math.max(0.75, post.cover.height / post.cover.width)) : 1;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={post.title} style={[styles.tile, { width, backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={{ width, height: width * ratio, backgroundColor: colors.surfaceRaised }}>
        {post.cover ? <Image source={post.cover.url} placeholder={post.cover.blurhash ? { blurhash: post.cover.blurhash } : undefined} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        {post.media_count > 1 ? (
          <View style={styles.stack}>
            <Layers size={14} color="#fff" />
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <AppText variant="caption" numberOfLines={2}>
          {post.title}
        </AppText>
        {post.water_name || post.species ? (
          <AppText variant="tiny" tone="accent" numberOfLines={1}>
            {[post.species?.name, post.water_name].filter(Boolean).join(' · ')}
          </AppText>
        ) : null}
        <View style={styles.meta}>
          <View style={[styles.avatar, { backgroundColor: colors.accentSoft }]}>
            {post.author.avatar_url ? <Image source={post.author.avatar_url} style={StyleSheet.absoluteFill} /> : <AppText variant="tiny">{post.author.display_name.charAt(0)}</AppText>}
          </View>
          <AppText variant="tiny" tone="secondary" numberOfLines={1} style={styles.flex}>
            {post.author.display_name}
          </AppText>
          <Heart size={12} color={colors.textSecondary} />
          <AppText variant="tiny" tone="secondary">
            {post.likes_count}
          </AppText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', marginBottom: Spacing.sm },
  stack: { position: 'absolute', top: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 8, padding: 4 },
  body: { padding: Spacing.sm, gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  avatar: { width: 16, height: 16, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
