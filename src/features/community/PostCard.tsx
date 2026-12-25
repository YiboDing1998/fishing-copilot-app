import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Play } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { photoUrl, postsApi, type Post } from '@/services/api/posts';
import { Skin, Spacing, useTheme, round } from '@/theme';
import { Avatar } from '../people/Avatar';
import { COMMUNITY_OPEN } from './open';
import { hue, nice, postTitle } from './post-text';

/** Where a post has no photo: a flat block, the same one for the same fish. */
const BLOCKS = [Skin.peri, Skin.pink, Skin.sky, Skin.soft];

/** A post in a two-column feed: cover (or the fish in big letters), title, author, likes. */
export function PostCard({ post, width }: { post: Post; width: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [like, setLike] = useState({ liked: post.liked, likes: post.likes });
  const cover = post.photos[0];
  const ratio = cover ? Math.min(4 / 3, Math.max(3 / 4, cover.height / Math.max(1, cover.width))) : 1;
  // Owner 12/16: the first line the angler wrote (a sample's photo credit is on the next), else what was caught where
  const title = (post.note ?? '').split('\n')[0].trim() || postTitle(post);
  const toggle = async () => {
    try {
      const r = await postsApi.like(post.id);
      setLike({ liked: r.liked, likes: r.likes });
    } catch {
      // Stays as it was; the next load shows the server's count.
    }
  };
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
      accessibilityRole="link"
      accessibilityLabel={postTitle(post)}
      style={[styles.card, { width, backgroundColor: colors.surface }]}
    >
      <View style={{ width, height: width * ratio }}>
        {cover ? (
          <Image source={photoUrl(cover, true)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.word, { backgroundColor: BLOCKS[hue(post.species || post.water) % BLOCKS.length] }]}>
            <AppText style={styles.wordText}>{post.count ? nice(post.species) || t('posts.catch') : t('posts.skunked')}</AppText>
          </View>
        )}
        {cover?.video ? (
          <View style={styles.play}>
            <Play size={14} color="#fff" fill="#fff" />
          </View>
        ) : null}
        {post.mine ? (
          <View style={styles.vis}>
            <AppText style={[styles.visText, { color: post.visibility === 'public' ? '#FFFFFF' : '#A9B7FF' }]}>
              {t(post.visibility === 'public' ? 'posts.public' : 'posts.private')}
            </AppText>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <AppText numberOfLines={2} style={styles.title}>
          {title}
        </AppText>
        <View style={styles.foot}>
          <Pressable
            style={styles.by}
            onPress={post.author_handle ? () => router.push({ pathname: '/user/[id]', params: { id: post.author_handle as string } }) : undefined}
            accessibilityRole="link"
          >
            <Avatar name={post.author} url={post.author_avatar} size={20} />
            <AppText tone="secondary" numberOfLines={1} style={[styles.flex, styles.footText]}>
              {post.mine ? t('posts.me') : post.author}
            </AppText>
          </Pressable>
          {post.sample ? (
            <View style={[styles.sample, { borderColor: colors.border }]}>
              <AppText tone="secondary" style={styles.sampleText}>
                {t('posts.example')}
              </AppText>
            </View>
          ) : null}
          {COMMUNITY_OPEN ? (
            <Pressable
              onPress={() => void toggle()}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t('posts.like')}
              accessibilityState={{ selected: like.liked }}
            >
              <AppText style={[styles.like, { color: like.liked ? Skin.noText : colors.textSecondary }]}>
                {like.liked ? '♥' : '♡'} {like.likes || ''}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

/** Two columns, each card added to the shorter one so the columns stay even. */
export function waterfall(posts: Post[]): [Post[], Post[]] {
  const out: [Post[], Post[]] = [[], []];
  const height = [0, 0];
  for (const p of posts) {
    const side = height[0] <= height[1] ? 0 : 1;
    out[side].push(p);
    const c = p.photos[0];
    height[side] += (c ? c.height / Math.max(1, c.width) : 1) + 0.45;
  }
  return out;
}

const styles = StyleSheet.create({
  card: { borderRadius: round(12), overflow: 'hidden', marginBottom: Spacing.sm },
  word: { alignItems: 'center', justifyContent: 'center', padding: 14 },
  wordText: { color: Skin.ink, textAlign: 'center', fontSize: 22, lineHeight: 28, fontWeight: '800' },
  play: { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: round(12), padding: 5 },
  vis: { position: 'absolute', top: 8, left: 8, backgroundColor: 'rgba(11,19,20,0.8)', borderRadius: round(999), paddingHorizontal: 8, paddingVertical: 2 },
  visText: { fontSize: 11, fontWeight: '700' },
  body: { paddingTop: 8, paddingHorizontal: 10, paddingBottom: 10 },
  title: { fontSize: 14.5, fontWeight: '600', lineHeight: 20, marginBottom: 8 },
  footText: { fontSize: 12, lineHeight: 19 },
  sample: { borderWidth: 1, borderRadius: round(999), paddingHorizontal: 6 },
  sampleText: { fontSize: 10.5, lineHeight: 16, fontWeight: '700' },
  like: { fontSize: 14, lineHeight: 22 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  by: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  flex: { flex: 1 },
});
