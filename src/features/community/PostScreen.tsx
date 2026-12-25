import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Forward, Heart, MessageCircle, MoreHorizontal, Play, Send } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { showError } from '@/components/app/show-error';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { serverUrl } from '@/services/api/client';
import { mapboxToken } from '@/services/api/geo';
import { photoUrl, postsApi, type Comment, type Post } from '@/services/api/posts';
import { Backdrop, Radius, Skin, useTheme, round } from '@/theme';
import { Avatar } from '../people/Avatar';
import { FollowButton } from '../people/FollowButton';
import { CatchRecordCards } from '../log/CatchRecordCards';
import { CatchTag } from './CatchTag';
import { ComingSoon } from './ComingSoon';
import { COMMUNITY_OPEN } from './open';
import { postMenu } from './PostMenu';
import { PostText } from './PostText';
import { WaterFill } from './WaterFill';
import { postTitle } from './post-text';
import { dialog } from '@/components/ui/dialog';

const openPerson = (handle?: string) => handle && router.push({ pathname: '/user/[id]', params: { id: handle } });

const LIKED = Skin.noText;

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
      <Backdrop style={[styles.root]}>
        <NavHeader line title={t('posts.post')} />
        {error ? <ErrorView message={error} onRetry={() => void load()} /> : <LoadingView />}
      </Backdrop>
    );
  }

  if (!post.mine && !COMMUNITY_OPEN) return <ComingSoon />;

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
      showError(err);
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
  const tallest = post.photos.reduce((m, ph) => Math.max(m, ph.height / Math.max(1, ph.width)), 0);
  // The photo box takes the tallest photo's shape, kept between 16:9 and 3:4. A photo of another shape sits on a blurred
  // copy of itself rather than black bars.
  const boxRatio = Math.min(4 / 3, Math.max(9 / 16, tallest || 1));
  const mediaH = width * boxRatio;

  return (
    <Backdrop style={[styles.root]}>
      <NavHeader
        line
        title=""
        right={
          <View style={styles.top}>
            <Pressable style={styles.who} onPress={() => openPerson(post.author_handle)} accessibilityRole="link">
              <Avatar name={post.author} url={post.author_avatar} size={30} />
              <AppText numberOfLines={1} style={styles.author}>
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
                <MessageCircle size={22} color={colors.text} />
              </Pressable>
            ) : null}
            {shareable && COMMUNITY_OPEN ? (
              <Pressable
                onPress={() => void Share.share({ message: `${title}\n${serverUrl(`/#/p/${post.id}`)}` })}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={t('posts.share')}
              >
                <Forward size={22} color={colors.text} />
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
                  <View key={ph.id} style={[styles.dot, { backgroundColor: i === page ? '#FFFFFF' : 'rgba(255,255,255,0.5)' }]} />
                ))}
              </View>
            ) : null}
            <CatchTag post={post} />
          </View>
        ) : (
          <View style={styles.noPhoto}>
            <WaterFill />
            <CatchTag post={post} />
          </View>
        )}
        <View style={styles.text}>
          <PostText post={post} />
          <PlaceCard post={post} />
          {post.mine && !post.sample ? <CatchRecordCards post={post} onChanged={() => void load()} /> : null}
        </View>
        {COMMUNITY_OPEN ? (
          <View style={styles.comments}>
            <AppText tone="secondary" style={styles.count}>
              {comments.length ? t('posts.commentCount', { count: comments.length }) : t('posts.noComments')}
            </AppText>
            {comments.map((c) => (
              <View key={c.id} style={styles.comment}>
                <Pressable onPress={() => openPerson(c.author_handle)} accessibilityRole="link" accessibilityLabel={c.author}>
                  <Avatar name={c.author} url={c.author_avatar} size={30} />
                </Pressable>
                <View style={[styles.said, { borderBottomColor: colors.divider }]}>
                  <View style={styles.row}>
                    <AppText tone="secondary" style={styles.by}>
                      {c.mine ? t('posts.me') : c.author}
                    </AppText>
                    {c.by_owner ? <AppText style={styles.op}>{t('posts.author')}</AppText> : null}
                  </View>
                  <AppText style={styles.body}>{c.body}</AppText>
                  <View style={[styles.row, styles.under]}>
                    <AppText tone="secondary" style={styles.when}>
                      {new Date(c.created * 1000).toLocaleDateString(t('common.locale'), { month: 'short', day: 'numeric' })}
                    </AppText>
                    {c.can_delete ? (
                      <Pressable onPress={() => void removeComment(c)} hitSlop={6} accessibilityRole="button">
                        <AppText tone="secondary" style={styles.when}>
                          {t('posts.delete')}
                        </AppText>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              </View>
            ))}
            {!comments.length ? (
              <AppText tone="secondary" style={styles.none}>
                {shareable ? t('posts.commentHint') : t('posts.privateHint')}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </KeyboardChatScrollView>
      {/* Moves with the keyboard; its safe-area padding goes under the keyboard. */}
      {COMMUNITY_OPEN ? (
        <KeyboardStickyView
          offset={{ opened: insets.bottom }}
          style={[styles.bar, { paddingBottom: insets.bottom + 8, borderTopColor: colors.divider, backgroundColor: Skin.dock }]}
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
            style={[styles.input, { backgroundColor: colors.surfaceRaised, color: colors.text }]}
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
                <Heart size={22} color={post.liked ? LIKED : colors.text} fill={post.liked ? LIKED : 'transparent'} />
                {post.likes ? <AppText style={styles.n}>{post.likes}</AppText> : null}
              </Pressable>
              <View style={styles.act}>
                <MessageCircle size={22} color={colors.text} />
                {comments.length ? <AppText style={styles.n}>{comments.length}</AppText> : null}
              </View>
            </>
          )}
        </KeyboardStickyView>
      ) : null}
    </Backdrop>
  );
}

/** Where it was, with a small map, and the way to it on the Map tab (owner 12/11; the web app's map_card.js where()). */
function PlaceCard({ post }: { post: Post }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [key, setKey] = useState('');
  useEffect(() => {
    void mapboxToken().then(setKey);
  }, []);
  if (post.lat == null || post.lon == null) return null;
  const at = `${(+post.lon).toFixed(4)},${(+post.lat).toFixed(4)}`;
  const marker = post.approximate ? '' : `pin-s+${post.mine ? '3b82f6' : 'ef5b5f'}(${at})/`;
  const pic = key
    ? `https://api.mapbox.com/styles/v1/mapbox/streets-v12/static/${marker}${at},${post.approximate ? 10 : 12}/200x140@2x?access_token=${key}&attribution=false&logo=false`
    : '';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/map', params: { post: post.id, at: String(Date.now()) } })}
      accessibilityRole="button"
      style={[styles.where, { borderColor: colors.border, backgroundColor: colors.surface }]}
    >
      <View style={styles.whereMap}>
        {pic ? <Image source={pic} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        {post.approximate ? <View style={styles.approx} /> : null}
      </View>
      <View style={styles.whereWords}>
        <AppText numberOfLines={1} style={styles.whereName}>
          {post.water || t('posts.theSpot')}
        </AppText>
        <AppText tone="secondary" style={styles.whereLine}>
          {[[post.county, post.state].filter(Boolean).join(', '), post.approximate ? t('posts.approximate') : ''].filter(Boolean).join(' · ')}
        </AppText>
        <AppText style={[styles.whereGo, { color: colors.accentText }]}>{t('posts.seeOnMap')}</AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  playBig: { position: 'absolute', alignSelf: 'center', top: '42%', backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: round(30), padding: 14 },
  dots: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { paddingTop: 18, paddingHorizontal: 16, paddingBottom: 6, gap: 12 },
  where: { flexDirection: 'row', alignItems: 'stretch', gap: 12, marginTop: 2, padding: 8, borderWidth: 1, borderRadius: round(14) },
  whereMap: { width: 100, height: 70, borderRadius: round(10), backgroundColor: '#CFE3EE', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  approx: { width: 34, height: 34, borderRadius: round(17), backgroundColor: 'rgba(239,91,95,0.22)', borderWidth: 2, borderColor: Skin.no },
  whereWords: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 3 },
  whereName: { fontSize: 15, fontWeight: '700' },
  whereLine: { fontSize: 12.5 },
  whereGo: { fontSize: 13, fontWeight: '600' },
  comments: { paddingTop: 12, paddingHorizontal: 16, paddingBottom: 24, borderTopWidth: 8, borderTopColor: Skin.line, marginTop: 10, gap: 16 },
  count: { fontSize: 14, fontWeight: '600', marginTop: 6 },
  none: { fontSize: 14 },
  comment: { flexDirection: 'row', gap: 10 },
  send: { borderRadius: round(18), width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  n: { fontSize: 15, lineHeight: 21 },
  noPhoto: { height: 200, overflow: 'hidden' },
  author: { flexShrink: 1, fontSize: 15, lineHeight: 22, fontWeight: '700' },
  said: { flex: 1, minWidth: 0, borderBottomWidth: 1, paddingBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  under: { gap: 12 },
  by: { fontSize: 13, lineHeight: 19 },
  op: {
    fontSize: 10.5,
    lineHeight: 15,
    fontWeight: '700',
    color: Skin.ink,
    borderWidth: 1,
    borderColor: Skin.peri,
    borderRadius: round(999),
    paddingHorizontal: 6,
  },
  body: { marginVertical: 4, fontSize: 14.5, lineHeight: 22.5 },
  when: { fontSize: 12, lineHeight: 18 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 8, borderTopWidth: 1 },
  input: { flex: 1, minWidth: 0, borderRadius: Radius.full, paddingHorizontal: 16, paddingVertical: 10, fontSize: 16 },
  act: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 6 },
});
