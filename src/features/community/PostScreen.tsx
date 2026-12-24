import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Heart, MessageCircle, MoreHorizontal, Play, Send, Share2 } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { showError } from '@/components/app/show-error';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { ErrorView, LoadingView } from '@/components/ui/state-views';
import { serverUrl } from '@/services/api/client';
import { mapboxToken } from '@/services/api/geo';
import { photoUrl, postsApi, type Comment, type Post } from '@/services/api/posts';
import { Radius, Spacing, useTheme } from '@/theme';
import { Avatar } from '../people/Avatar';
import { FollowButton } from '../people/FollowButton';
import { CatchRecordCards } from '../log/CatchRecordCards';
import { methodLabel } from '../log/methods';
import { postMenu } from './PostMenu';
import { PostWords } from './PostWords';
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
          <AppText style={styles.title}>{title}</AppText>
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
          {nums.length ? (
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
          ) : null}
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
          <PlaceCard post={post} />
          {post.mine && !post.sample ? <CatchRecordCards post={post} onChanged={() => void load()} /> : null}
        </View>
        <View style={styles.comments}>
          <AppText tone="secondary" style={styles.count}>
            {comments.length ? t('posts.commentCount', { count: comments.length }) : t('posts.noComments')}
          </AppText>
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
            <AppText tone="secondary" style={styles.none}>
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

const TAG = '#FF9A3C';
const TAG_INK = '#2A1606';

/** The catch over the photo: the fish (× count), or "No catch". */
function CatchTag({ post, inline }: { post: Post; inline?: boolean }) {
  const { t } = useTranslation();
  const label = post.count
    ? `${nice(post.species) || t('posts.catch')}${post.count > 1 ? ` × ${post.count}` : ''}`
    : post.species
      ? t('posts.noSpecies', { species: nice(post.species) })
      : t('posts.noCatch');
  const name = post.count ? nice(post.species) || t('posts.catch') : label;
  return (
    <View style={[styles.tag, inline ? styles.tagInline : null, { backgroundColor: post.count ? TAG : '#D9E2DE' }]}>
      <View style={styles.tagDot} />
      <AppText numberOfLines={1} style={[styles.tagName, { color: post.count ? TAG_INK : '#1B2624' }]}>
        {name}
      </AppText>
      {post.count > 1 ? <AppText style={[styles.tagCount, { color: TAG_INK }]}>{`× ${post.count}`}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1, gap: 2 },
  flexShrink: { flexShrink: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch' },
  who: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  playBig: { position: 'absolute', alignSelf: 'center', top: '42%', backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 30, padding: 14 },
  dots: { position: 'absolute', bottom: 10, alignSelf: 'center', flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  tag: {
    position: 'absolute',
    left: 14,
    bottom: 26,
    maxWidth: '90%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 999,
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 14,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  tagInline: { position: 'relative', left: 0, bottom: 0, alignSelf: 'flex-start' },
  tagDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: 'rgba(42,22,6,0.85)' },
  tagName: { fontSize: 18, fontWeight: '800', letterSpacing: -0.2, flexShrink: 1 },
  tagCount: { fontSize: 13, fontWeight: '700', opacity: 0.75 },
  text: { paddingTop: 18, paddingHorizontal: 16, paddingBottom: 6, gap: 12 },
  title: { fontSize: 19, fontWeight: '700', lineHeight: 26 },
  note: { fontSize: 15.5, lineHeight: 26 },
  small: { fontSize: 11.5 },
  rig: { borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, gap: 2 },
  rigHow: { fontSize: 15, fontWeight: '700', color: TAG },
  rigText: { fontSize: 14, lineHeight: 21 },
  nums: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  numValue: { fontSize: 15, fontWeight: '600' },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hash: { color: '#8FC7FF', fontSize: 14 },
  size: { fontSize: 14, fontWeight: '600' },
  meta: { fontSize: 12.5 },
  where: { flexDirection: 'row', alignItems: 'stretch', gap: 12, marginTop: 2, padding: 8, borderWidth: 1, borderRadius: 14 },
  whereMap: { width: 100, height: 70, borderRadius: 10, backgroundColor: '#CFE3EE', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  approx: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(239,91,95,0.22)', borderWidth: 2, borderColor: '#EF5B5F' },
  whereWords: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 3 },
  whereName: { fontSize: 15, fontWeight: '700' },
  whereLine: { fontSize: 12.5 },
  whereGo: { fontSize: 13, fontWeight: '600' },
  comments: { paddingTop: 12, paddingHorizontal: 16, paddingBottom: 24, borderTopWidth: 8, borderTopColor: '#0F1A19', marginTop: 10, gap: 16 },
  count: { fontSize: 14, fontWeight: '600', marginTop: 6 },
  none: { fontSize: 14 },
  comment: { flexDirection: 'row', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  op: { borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: Spacing.md, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  input: { flex: 1, borderRadius: Radius.full, paddingHorizontal: 14, paddingVertical: 9, fontSize: 15 },
  send: { borderRadius: 18, width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  act: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
