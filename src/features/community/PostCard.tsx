import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Heart, Play } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { photoUrl, postsApi, type Post } from '@/services/api/posts';
import { likeChanged } from '@/services/queries';
import { Block, Fonts, Radius, Spacing, useTheme } from '@/theme';
import { Avatar } from '../people/Avatar';
import { hue, nice, postTitle } from './post-text';

// About half the cards are a tinted tile, by post id, so a card keeps its colour from one load to the next.
const TINTS = [Block.lime, Block.pink, Block.peri];
// A post without a photo shows the fish as a word on a colour block: [block, word].
const WORD_BLOCKS = [
  [Block.cobalt, '#FFFFFF'],
  [Block.coral, Block.ink],
  [Block.ink, Block.lime],
];
const INSET = 5;

/** A post in a two-column feed: cover (or the fish in big letters), title, author, likes. */
export function PostCard({ post, width }: { post: Post; width: number }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [like, setLike] = useState({ liked: post.liked, likes: post.likes });
  // The list has the post anew (liked on its own page, or loaded again): the card shows that, not what it began with,
  // or the next tap would undo the like it does not show.
  const [from, setFrom] = useState(post);
  if (from !== post) {
    setFrom(post);
    setLike({ liked: post.liked, likes: post.likes });
  }
  const cover = post.photos[0];
  const ratio = cover ? Math.min(1.4, Math.max(0.75, cover.height / Math.max(1, cover.width))) : 1;
  const tint = TINTS[hue(post.id) % (TINTS.length * 2)];
  const ink = tint ? Block.ink : colors.text;
  const [block, word] = WORD_BLOCKS[hue(post.species || post.water) % WORD_BLOCKS.length];
  const inner = width - INSET * 2;
  const toggle = async () => {
    try {
      const r = await postsApi.like(post.id);
      setLike({ liked: r.liked, likes: r.likes });
      likeChanged(post.id, { liked: r.liked, likes: r.likes });
    } catch {
      // Stays as it was; the next load shows the server's count.
    }
  };
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
      accessibilityRole="link"
      accessibilityLabel={postTitle(post)}
      style={[styles.card, { width, backgroundColor: tint ?? colors.surface }]}
    >
      <View style={[styles.cover, { width: inner, height: inner * ratio }]}>
        {cover ? (
          <Image source={photoUrl(cover, true)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.word, { backgroundColor: block }]}>
            <AppText variant="h2" style={[styles.center, { color: word }]}>
              {post.count ? nice(post.species) || t('posts.catch') : t('posts.skunked')}
            </AppText>
          </View>
        )}
        {cover?.video ? (
          <View style={styles.play}>
            <Play size={13} color="#fff" fill="#fff" />
          </View>
        ) : null}
        {post.mine ? (
          <View style={styles.vis}>
            <AppText variant="tiny" style={styles.white}>
              {t(post.visibility === 'public' ? 'posts.public' : 'posts.private')}
            </AppText>
          </View>
        ) : null}
      </View>
      <View style={styles.body}>
        <AppText numberOfLines={2} style={[styles.title, { color: ink }]}>
          {postTitle(post)}
        </AppText>
        <View style={styles.foot}>
          <Pressable
            style={styles.by}
            onPress={post.author_handle ? () => router.push({ pathname: '/user/[id]', params: { id: post.author_handle as string } }) : undefined}
            accessibilityRole="link"
          >
            <Avatar name={post.author} url={post.author_avatar} size={18} />
            <AppText variant="tiny" numberOfLines={1} style={[styles.flex, { color: ink }]}>
              {post.mine ? t('posts.me') : post.author}
            </AppText>
          </Pressable>
          {post.sample ? (
            <AppText variant="tiny" style={{ color: tint ? Block.ink : colors.accentText }}>
              {t('posts.example')}
            </AppText>
          ) : null}
          <Pressable
            onPress={() => void toggle()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('posts.like')}
            accessibilityState={{ selected: like.liked }}
            style={styles.like}
          >
            <Heart size={14} color={ink} fill={like.liked ? Block.coral : 'transparent'} />
            {like.likes ? (
              <AppText variant="tiny" style={{ color: ink }}>
                {like.likes}
              </AppText>
            ) : null}
          </Pressable>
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
  card: { borderRadius: Radius.xl, padding: INSET, marginBottom: Spacing.sm },
  cover: { borderRadius: Radius.xl - INSET, overflow: 'hidden' },
  word: { alignItems: 'center', justifyContent: 'center', padding: Spacing.sm },
  center: { textAlign: 'center' },
  white: { color: '#FFFFFF' },
  play: { position: 'absolute', top: 8, right: 8, backgroundColor: Block.ink, borderRadius: Radius.sm, padding: 6 },
  vis: { position: 'absolute', top: 8, left: 8, backgroundColor: Block.ink, borderRadius: Radius.sm - 2, paddingHorizontal: 7, paddingVertical: 3 },
  body: { paddingHorizontal: 7, paddingTop: 9, paddingBottom: 7, gap: 8 },
  title: { fontFamily: Fonts.black, fontSize: 14.5, lineHeight: 19 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  by: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  like: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  flex: { flex: 1 },
});
