import React, { useCallback, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Heart, MessageCircle, MoreHorizontal, Play, Send, Share2 } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { serverUrl } from '@/services/api/client';
import { photoUrl, postsApi, type Comment, type Post } from '@/services/api/posts';
import { Radius, Spacing, useTheme } from '@/theme';
import { Avatar } from '../people/Avatar';
import { FollowButton } from '../people/FollowButton';
import { methodLabel } from '../log/methods';
import { postMenu } from './PostMenu';
import { dayLabel, nice, postNumbers, postTitle } from './post-text';
import { dialog } from '@/components/ui/dialog';

const openPerson = (handle?: string) => handle && router.push({ pathname: '/user/[id]', params: { id: handle } });

/** One post: photos to swipe, the catch, the rig, the day's numbers, comments, like. */
export function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [words, setWords] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, c] = await Promise.all([postsApi.get(id), postsApi.comments(id).catch(() => [] as Comment[])]);
      setPost(p);
      setComments(c);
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

  if (!post) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <NavHeader title={t('posts.post')} />
        {error ? <ErrorView message={error} onRetry={() => void load()} /> : <LoadingView />}
      </View>
    );
  }

  const title = postTitle(post);
  const like = async () => {
    try {
      const r = await postsApi.like(post.id);
      setPost({ ...post, liked: r.liked, likes: r.likes });
    } catch {
      // Stays as it was.
    }
  };
  const send = async () => {
    const body = words.trim();
    if (!body) return;
    setSending(true);
    try {
      setComments(await postsApi.comment(post.id, body));
      setWords('');
    } catch (err) {
      dialog(t('common.error'), (err as Error).message);
    } finally {
      setSending(false);
    }
  };
  const removeComment = (c: Comment) =>
    postsApi.deleteComment(c.id).then(
      () => setComments((all) => all.filter((x) => x.id !== c.id)),
      (err: Error) => dialog(t('common.error'), err.message),
    );
  const shareable = post.visibility === 'public' || post.sample;
  const nums = postNumbers(post);
  const tags = [post.species && nice(post.species), post.water, post.state].filter(Boolean).map((s) => `#${(s as string).replace(/\s+/g, '')}`);
  const sized = [post.length_in && `${post.length_in} in`, post.weight_lb && `${post.weight_lb} lb`].filter(Boolean).join(' · ');
  const hour = post.caught_at && post.caught_at.length > 10 ? post.caught_at.slice(11, 16) : '';
  const place = [post.county && (t('posts.county', { county: post.county }) as string), post.state].filter(Boolean).join(', ');
  const meta = [dayLabel(post.fished_on) + (hour ? ` ${hour}` : ''), place, post.approximate ? t('posts.approximate') : '']
    .filter(Boolean)
    .join(t('posts.comma'));
  const tallest = post.photos.reduce((m, ph) => Math.max(m, ph.height / Math.max(1, ph.width)), 0);
  // The photo box takes the tallest photo's shape, kept between 16:9 and 3:4. A photo of another shape sits on a blurred
  // copy of itself rather than black bars.
  const boxRatio = Math.min(4 / 3, Math.max(9 / 16, tallest || 1));
  const mediaH = width * boxRatio;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <NavHeader
        title=""
        right={
          <View style={styles.top}>
            <Pressable style={styles.who} onPress={() => openPerson(post.author_handle)} accessibilityRole="link">
              <Avatar name={post.author} url={post.author_avatar} size={28} />
              <AppText variant="body" numberOfLines={1} style={styles.flexShrink}>
                {post.mine ? t('posts.me') : post.author}
              </AppText>
            </Pressable>
            {post.author_handle && !post.mine ? <FollowButton handle={post.author_handle} followed={post.author_followed} /> : null}
            {post.author_handle && !post.mine && !post.sample ? (
              <Pressable
                onPress={() => router.push({ pathname: '/messages/[id]', params: { id: post.author_handle as string } })}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={t('posts.messageAuthor')}
              >
                <MessageCircle size={21} color={colors.text} />
              </Pressable>
            ) : null}
            {shareable ? (
              <Pressable
                onPress={() => void Share.share({ message: `${title}\n${serverUrl(`/#/p/${post.id}`)}` })}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={t('posts.share')}
              >
                <Share2 size={20} color={colors.text} />
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => postMenu(post, (gone) => (gone ? router.back() : void load()))}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={t('posts.more')}
            >
              <MoreHorizontal size={22} color={colors.text} />
            </Pressable>
          </View>
        }
      />
      <KeyboardChatScrollView offset={insets.bottom} keyboardShouldPersistTaps="handled">
        {post.photos.length ? (
          <View>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
            >
              {post.photos.map((ph) => (
                <View key={ph.id} style={{ width, height: mediaH, backgroundColor: colors.surface, overflow: 'hidden' }}>
                  {Math.abs(ph.height / Math.max(1, ph.width) - boxRatio) > 0.02 ? (
                    <Image source={photoUrl(ph, !!ph.video)} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={30} />
                  ) : null}
                  <Image source={photoUrl(ph, !!ph.video)} style={StyleSheet.absoluteFill} contentFit="contain" accessibilityLabel={title} />
                  {ph.video ? (
                    <View style={styles.playBig}>
                      <Play size={28} color="#fff" fill="#fff" />
                    </View>
                  ) : null}
                </View>
              ))}
            </ScrollView>
            {post.photos.length > 1 ? (
              <View style={styles.dots}>
                {post.photos.map((ph, i) => (
                  <View key={ph.id} style={[styles.dot, { backgroundColor: i === page ? colors.accent : 'rgba(255,255,255,0.5)' }]} />
                ))}
              </View>
            ) : null}
            <CatchTag post={post} />
          </View>
        ) : null}
        <View style={styles.text}>
          {!post.photos.length ? <CatchTag post={post} inline /> : null}
          <AppText variant="h2">{title}</AppText>
          {post.note ? <AppText variant="bodyRegular">{post.note}</AppText> : null}
          {post.method || post.rig ? (
            <View style={[styles.rig, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <AppText variant="tiny" tone="secondary">
                {t('posts.caughtOn')}
              </AppText>
              {post.method ? <AppText variant="body">{methodLabel(post.method)}</AppText> : null}
              {post.rig ? (
                <AppText variant="caption" tone="secondary">
                  {post.rig}
                </AppText>
              ) : null}
            </View>
          ) : null}
          {nums.length ? (
            <View style={styles.nums}>
              {nums.map(([label, value]) => (
                <View key={label} style={[styles.num, { backgroundColor: colors.surface }]}>
                  <AppText variant="tiny" tone="secondary">
                    {label}
                  </AppText>
                  <AppText variant="caption">{value}</AppText>
                </View>
              ))}
            </View>
          ) : null}
          {tags.length ? (
            <AppText variant="caption" tone="accent">
              {tags.join('  ')}
            </AppText>
          ) : null}
          {sized ? <AppText variant="caption">📏 {sized}</AppText> : null}
          <AppText variant="small" tone="secondary">
            {meta}
          </AppText>
        </View>
        <View style={[styles.comments, { borderTopColor: colors.divider }]}>
          <AppText variant="h3">{comments.length ? t('posts.commentCount', { count: comments.length }) : t('posts.noComments')}</AppText>
          {comments.map((c) => (
            <View key={c.id} style={styles.comment}>
              <Pressable onPress={() => openPerson(c.author_handle)} accessibilityRole="link" accessibilityLabel={c.author}>
                <Avatar name={c.author} url={c.author_avatar} size={30} />
              </Pressable>
              <View style={styles.flex}>
                <View style={styles.row}>
                  <AppText variant="caption" tone="secondary">
                    {c.mine ? t('posts.me') : c.author}
                  </AppText>
                  {c.by_owner ? (
                    <View style={[styles.op, { backgroundColor: colors.accentSoft }]}>
                      <AppText variant="tiny" tone="accent">
                        {t('posts.author')}
                      </AppText>
                    </View>
                  ) : null}
                </View>
                <AppText variant="bodyRegular">{c.body}</AppText>
                <View style={styles.row}>
                  <AppText variant="tiny" tone="secondary">
                    {new Date(c.created * 1000).toLocaleDateString(t('common.locale'), { month: 'short', day: 'numeric' })}
                  </AppText>
                  {c.can_delete ? (
                    <Pressable onPress={() => void removeComment(c)} hitSlop={6} accessibilityRole="button">
                      <AppText variant="tiny" tone="secondary">
                        {t('posts.delete')}
                      </AppText>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>
          ))}
          {!comments.length ? (
            <AppText variant="caption" tone="secondary">
              {shareable ? t('posts.commentHint') : t('posts.privateHint')}
            </AppText>
          ) : null}
        </View>
      </KeyboardChatScrollView>
      {/* Moves with the keyboard; its safe-area padding goes under the keyboard. */}
      <KeyboardStickyView
        offset={{ opened: insets.bottom }}
        style={[styles.bar, { paddingBottom: insets.bottom + 8, borderTopColor: colors.divider, backgroundColor: colors.background }]}
      >
        <TextInput
          value={words}
          onChangeText={setWords}
          placeholder={t('posts.saySomething')}
          placeholderTextColor={colors.muted}
          maxLength={500}
          editable={!sending}
          onSubmitEditing={() => void send()}
          returnKeyType="send"
          style={[styles.input, { backgroundColor: colors.surface, color: colors.text }]}
        />
        {words.trim() ? (
          <Pressable
            onPress={() => void send()}
            disabled={sending}
            style={[styles.send, { backgroundColor: colors.accent }]}
            accessibilityRole="button"
            accessibilityLabel={t('common.send')}
          >
            <Send size={18} color={colors.onAccent} />
          </Pressable>
        ) : (
          <>
            <Pressable
              onPress={() => void like()}
              style={styles.act}
              accessibilityRole="button"
              accessibilityLabel={t('posts.like')}
              accessibilityState={{ selected: post.liked }}
            >
              <Heart size={22} color={post.liked ? colors.bad : colors.text} fill={post.liked ? colors.bad : 'transparent'} />
              <AppText variant="caption">{post.likes || ''}</AppText>
            </Pressable>
            <View style={styles.act}>
              <MessageCircle size={22} color={colors.text} />
              <AppText variant="caption">{comments.length || ''}</AppText>
            </View>
          </>
        )}
      </KeyboardStickyView>
    </View>
  );
}

/** The catch over the photo: the fish (× count), or "No catch". */
function CatchTag({ post, inline }: { post: Post; inline?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const label = post.count
    ? `${nice(post.species) || t('posts.catch')}${post.count > 1 ? ` × ${post.count}` : ''}`
    : post.species
      ? t('posts.noSpecies', { species: nice(post.species) })
      : t('posts.noCatch');
  return (
    <View style={[styles.tag, inline ? styles.tagInline : null, { backgroundColor: post.count ? colors.accent : colors.surfaceRaised }]}>
      <AppText variant="caption" tone={post.count ? 'onAccent' : 'secondary'}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, gap: 2 },
  flexShrink: { flexShrink: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  playBig: { position: 'absolute', alignSelf: 'center', top: '42%', backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 30, padding: 14 },
  dots: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  tag: { position: 'absolute', left: 12, bottom: 12, borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  tagInline: { position: 'relative', left: 0, bottom: 0, alignSelf: 'flex-start' },
  text: { padding: Spacing.md, gap: Spacing.sm },
  rig: { borderRadius: Radius.md, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.sm, gap: 2 },
  nums: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  num: { borderRadius: Radius.md, paddingHorizontal: 10, paddingVertical: 6, gap: 2 },
  comments: { borderTopWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: Spacing.md },
  comment: { flexDirection: 'row', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  op: { borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: Spacing.md, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, borderRadius: Radius.full, paddingHorizontal: 14, paddingVertical: 9, fontSize: 15 },
  send: { borderRadius: 18, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  act: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
