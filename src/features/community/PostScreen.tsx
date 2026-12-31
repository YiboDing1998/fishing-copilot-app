import React, { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, StyleSheet, TextInput, useWindowDimensions, View, type TextInputInstance } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Bookmark, Heart, MessageCircle, MoreHorizontal, Play, Share2, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { SendButton } from '@/components/ui/send-button';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { serverUrl } from '@/services/api/client';
import { COMMENT_MAX, photoUrl, postsApi, type Comment, type Post } from '@/services/api/posts';
import { queryClient } from '@/services/query';
import { likeChanged } from '@/services/queries';
import { Block, Fonts, Radius, Spacing, useTheme } from '@/theme';
import { Avatar } from '../people/Avatar';
import { blockPerson } from '../people/block';
import { FollowButton } from '../people/FollowButton';
import { methodLabel } from '../log/methods';
import { withoutComment } from './comment-threads';
import { CommentThreads } from './CommentThreads';
import { MediaViewer } from './MediaViewer';
import { showMenu } from './menu';
import { postMenu } from './PostMenu';
import { dayLabel, nice, postNumbers, postTitle } from './post-text';
import { ReportSheet, type ReportTarget } from './ReportSheet';

const openPerson = (handle?: string) => handle && router.push({ pathname: '/user/[id]', params: { id: handle } });

/**
 * One post: photos to swipe (tap one to see it full screen, or to play the video), the catch, the rig, the day's
 * numbers, tags that open a search, the comments with their replies, and like, save and comment at the bottom.
 */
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
  // The comment being answered: the next thing sent is a reply to it.
  const [replyTo, setReplyTo] = useState<Comment | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  // The first-level comment my last reply went under: its replies show unfolded, so the reply is seen to be there.
  const [repliedIn, setRepliedIn] = useState('');
  const input = useRef<TextInputInstance>(null);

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
  const fail = (err: Error) => Alert.alert(t('common.error'), err.message);
  const like = async () => {
    try {
      const r = await postsApi.like(post.id);
      // On top of the post as it is by then: a save tapped meanwhile must not be undone on screen by this answer.
      setPost((p) => (p ? { ...p, liked: r.liked, likes: r.likes } : p));
      likeChanged(post.id, { liked: r.liked, likes: r.likes });
    } catch {
      // Stays as it was.
    }
  };
  const save = () =>
    postsApi.save(post.id, !post.saved).then((r) => {
      setPost((p) => (p ? { ...p, ...r } : p));
      void queryClient.invalidateQueries({ queryKey: ['posts', 'saved'] });
    }, fail);
  const send = async () => {
    const body = words.trim();
    if (!body) return;
    setSending(true);
    try {
      setComments(await postsApi.comment(post.id, body, replyTo?.id));
      setRepliedIn(replyTo ? replyTo.parent || replyTo.id : '');
      setWords('');
      setReplyTo(null);
    } catch (err) {
      fail(err as Error);
    } finally {
      setSending(false);
    }
  };
  const answer = (c: Comment) => {
    setReplyTo(c);
    input.current?.focus();
  };
  const likeComment = (c: Comment) =>
    postsApi.likeComment(c.id, !c.liked).then((r) => setComments((all) => all.map((x) => (x.id === c.id ? { ...x, ...r } : x))), fail);
  // A first-level comment goes with its replies, other anglers' too, so it asks first.
  const removeComment = (c: Comment) =>
    Alert.alert(t('posts.deleteCommentAsk'), !c.parent && comments.some((x) => x.parent === c.id) ? t('posts.deleteCommentReplies') : undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('posts.delete'),
        style: 'destructive',
        onPress: () =>
          void postsApi.deleteComment(c.id).then(() => {
            setComments((all) => withoutComment(all, c.id));
            if (replyTo && (replyTo.id === c.id || replyTo.parent === c.id)) setReplyTo(null);
          }, fail),
      },
    ]);
  // The post's own author blocked (from the post or from a comment of theirs): the post is no longer theirs to see, and
  // liking or commenting would fail, so the page closes. Anyone else: their comments go from the list.
  const afterBlock = (handle?: string) => (handle && handle === post.author_handle ? router.back() : void load());
  const commentMenu = (c: Comment) => {
    const who = c.author_handle ? { handle: c.author_handle, name: c.author } : undefined;
    showMenu([
      { label: t('posts.report'), danger: true, go: () => setReporting({ kind: 'comment', id: c.id, who }) },
      ...(who ? [{ label: t('people.blockName', { name: who.name }), danger: true, go: () => blockPerson(who, () => afterBlock(who.handle)) }] : []),
    ]);
  };
  const reportPost = () =>
    setReporting({ kind: 'post', id: post.id, who: post.author_handle && !post.sample ? { handle: post.author_handle, name: post.author } : undefined });
  const shareable = post.visibility === 'public' || post.sample;
  const nums = postNumbers(post);
  const tags = [...new Set([nice(post.species), post.water, post.state].filter(Boolean) as string[])];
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
  // The photos sit in a rounded frame inside the page's side padding.
  const mediaW = width - Spacing.md * 2;
  const mediaH = mediaW * boxRatio;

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
              onPress={() => postMenu(post, { after: (gone) => (gone ? router.back() : void load()), report: reportPost })}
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
          <View style={styles.media}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / mediaW))}
            >
              {post.photos.map((ph, i) => (
                <Pressable
                  key={ph.id}
                  onPress={() => setViewing(i)}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={t(ph.video ? 'posts.playVideo' : 'posts.viewPhoto')}
                  style={{ width: mediaW, height: mediaH, backgroundColor: colors.surface, overflow: 'hidden' }}
                >
                  {Math.abs(ph.height / Math.max(1, ph.width) - boxRatio) > 0.02 ? (
                    <Image source={photoUrl(ph, !!ph.video)} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={30} />
                  ) : null}
                  <Image source={photoUrl(ph, !!ph.video)} style={StyleSheet.absoluteFill} contentFit="contain" accessibilityLabel={title} />
                  {ph.video ? (
                    <View style={styles.playBig}>
                      <Play size={28} color="#fff" fill="#fff" />
                    </View>
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
            {post.photos.length > 1 ? (
              <View style={styles.dots}>
                {post.photos.map((ph, i) => (
                  <View key={ph.id} style={[styles.dot, { backgroundColor: i === page ? Block.lime : 'rgba(255,255,255,0.6)' }]} />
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
            <View style={[styles.rig, { backgroundColor: colors.surface }]}>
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
                  <AppText variant="caption" style={styles.strong}>
                    {value}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
          {tags.length ? (
            <View style={styles.tags}>
              {tags.map((tag) => (
                <Pressable key={tag} onPress={() => router.push({ pathname: '/search', params: { q: tag } })} hitSlop={5} accessibilityRole="link">
                  <AppText variant="caption" tone="accent" style={styles.strong}>
                    #{tag.replace(/\s+/g, '')}
                  </AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
          {sized ? <AppText variant="caption">📏 {sized}</AppText> : null}
          <AppText variant="small" tone="secondary">
            {meta}
          </AppText>
        </View>
        <View style={[styles.comments, { backgroundColor: colors.surface }]}>
          <AppText variant="h3">{comments.length ? t('posts.commentCount', { count: comments.length }) : t('posts.noComments')}</AppText>
          <CommentThreads
            comments={comments}
            openThread={repliedIn}
            onReply={answer}
            onLike={(c) => void likeComment(c)}
            onDelete={removeComment}
            onMore={commentMenu}
          />
          {!comments.length ? (
            <AppText variant="caption" tone="secondary">
              {shareable ? t('posts.commentHint') : t('posts.privateHint')}
            </AppText>
          ) : null}
        </View>
      </KeyboardChatScrollView>
      {/* Moves with the keyboard; its safe-area padding goes under the keyboard. */}
      <KeyboardStickyView offset={{ opened: insets.bottom }} style={[styles.bar, { paddingBottom: insets.bottom + 8, backgroundColor: colors.background }]}>
        {replyTo ? (
          <View style={styles.replying}>
            <AppText variant="small" tone="secondary" numberOfLines={1} style={styles.flexShrink}>
              {t('posts.replyingTo', { name: replyTo.mine ? t('posts.me') : replyTo.author })}
            </AppText>
            <Pressable onPress={() => setReplyTo(null)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <X size={15} color={colors.textSecondary} />
            </Pressable>
          </View>
        ) : null}
        <View style={styles.barRow}>
          <TextInput
            ref={input}
            value={words}
            onChangeText={setWords}
            placeholder={t(replyTo ? 'posts.reply' : 'posts.saySomething')}
            placeholderTextColor={colors.muted}
            maxLength={COMMENT_MAX}
            editable={!sending}
            onSubmitEditing={() => void send()}
            returnKeyType="send"
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.text, color: colors.text }]}
          />
          {words.trim() ? (
            <SendButton onPress={() => void send()} disabled={sending} />
          ) : (
            <>
              <Pressable
                onPress={() => void like()}
                style={styles.act}
                accessibilityRole="button"
                accessibilityLabel={t('posts.like')}
                accessibilityState={{ selected: post.liked }}
              >
                <Heart size={23} color={colors.text} fill={post.liked ? Block.coral : 'transparent'} />
                <AppText variant="caption" style={styles.strong}>
                  {post.likes || ''}
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => void save()}
                style={styles.act}
                accessibilityRole="button"
                accessibilityLabel={t('posts.save')}
                accessibilityState={{ selected: post.saved }}
              >
                <Bookmark size={23} color={colors.text} fill={post.saved ? Block.lime : 'transparent'} />
                <AppText variant="caption" style={styles.strong}>
                  {post.saves || ''}
                </AppText>
              </Pressable>
              <View style={styles.act}>
                <MessageCircle size={23} color={colors.text} />
                <AppText variant="caption" style={styles.strong}>
                  {comments.length || ''}
                </AppText>
              </View>
            </>
          )}
        </View>
      </KeyboardStickyView>
      <MediaViewer photos={post.photos} index={viewing} title={title} onClose={() => setViewing(null)} />
      <ReportSheet
        target={reporting}
        onClose={() => setReporting(null)}
        onBlocked={(target) => afterBlock(target.who?.handle)}
      />
    </View>
  );
}

/** The catch over the photo: the fish (× count), or "No catch". */
function CatchTag({ post, inline }: { post: Post; inline?: boolean }) {
  const { t } = useTranslation();
  const label = post.count
    ? `${nice(post.species) || t('posts.catch')}${post.count > 1 ? ` × ${post.count}` : ''}`
    : post.species
      ? t('posts.noSpecies', { species: nice(post.species) })
      : t('posts.noCatch');
  return (
    <View style={[styles.tag, inline ? styles.tagInline : null, { backgroundColor: post.count ? Block.lime : '#FFFFFF' }]}>
      <AppText variant="caption" style={styles.tagText}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, gap: 2 },
  flexShrink: { flexShrink: 1 },
  // As wide as the header leaves it, so a long name or a long Follow label shortens the name instead of covering Back.
  top: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 12 },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  media: { marginHorizontal: Spacing.md, borderRadius: Radius.xxl, overflow: 'hidden' },
  playBig: { position: 'absolute', alignSelf: 'center', top: '42%', backgroundColor: Block.ink, borderRadius: Radius.lg, padding: 14 },
  dots: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  // The catch as a tag on the photo: a lime block with the ink outline (white when nothing was caught).
  tag: { position: 'absolute', left: 12, bottom: 12, borderRadius: Radius.md, borderWidth: 2.5, borderColor: Block.ink, paddingHorizontal: 11, paddingVertical: 5 },
  tagText: { fontFamily: Fonts.black, color: Block.ink },
  strong: { fontFamily: Fonts.bold },
  tagInline: { position: 'relative', left: 0, bottom: 0, alignSelf: 'flex-start' },
  text: { padding: Spacing.md, gap: Spacing.sm },
  rig: { borderRadius: Radius.lg, paddingHorizontal: 14, paddingVertical: 12, gap: 3 },
  nums: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  num: { borderRadius: Radius.md, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4 },
  comments: { marginHorizontal: Spacing.md, marginBottom: Spacing.md, borderRadius: Radius.xl, padding: Spacing.md, gap: Spacing.md },
  bar: { paddingHorizontal: Spacing.md, paddingTop: 8, gap: 6 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  replying: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm, paddingHorizontal: 4 },
  input: { flex: 1, minWidth: 0, minHeight: 48, borderRadius: Radius.lg, borderWidth: 2.5, paddingHorizontal: 14, paddingVertical: 9, fontFamily: Fonts.medium, fontSize: 15 },
  act: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
