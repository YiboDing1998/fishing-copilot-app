import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { ListFilter, Settings } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { useTabBarSpace } from '@/components/ui/tab-bar-space';
import { serverUrl } from '@/services/api/client';
import { messagesApi } from '@/services/api/messages';
import type { Profile } from '@/services/api/people';
import { useMyProfile } from '@/services/queries';
import { useResearchPrefs } from '@/stores/researchPrefsStore';
import { Block, Fonts, Radius, Spacing, useTheme, withAlpha } from '@/theme';
import { SHORE } from '../collection/data/scenes';
import { useSky } from '../collection/queries';
import { lookAt, type Phase } from '../collection/sky';
import { EchoAvatar } from '../echo/EchoAvatar';
import { Avatar } from '../people/Avatar';
import { useMemory } from '../settings/queries';
import { CollectionTiles } from './CollectionTiles';

// The head lies on a picture that is dimmed with NIGHT in light and dark mode alike, so its type is fixed: white, like
// type on a colour block. The picture ends in a fade where "My collection" begins; from there the page is the theme's.
const NIGHT = '#070A12';
const FADE = 64;
/** How dark the picture is behind the counts and the buttons, at any hour. */
const LOW = 0.62;
/** The page's colour coming in over the picture's lower edge, slowly at first. */
const melt = (page: string) => [withAlpha(page, 0), withAlpha(page, 0.06), withAlpha(page, 0.25), withAlpha(page, 0.56), page] as const;
const WHITE = '#FFFFFF';
const DIM = 'rgba(255, 255, 255, 0.78)';
const FACE = 84;
const PILL = 46;
const ROUND = 44;

/** How far the picture is dimmed behind the name so white type reads on it: hardly at night, most under a bright sky. */
const SHADE: Record<Phase, number> = { night: 0.1, dawn: 0.4, dusk: 0.3, day: 0.46 };
const FALLS = SHORE.looks['night-clear'].falls.box;

/**
 * Behind the head, from the top edge of the page down to `box`: my cover photo, or without one the lake of My pond as
 * it looks at this hour. The lake is shown larger than the screen with the waterfall left of the name.
 */
function Backdrop({ cover, now, box }: { cover: string; now: number; box: number }) {
  const { width, height } = useWindowDimensions();
  const { colors } = useTheme();
  const { data: sky } = useSky();
  const { look, phase } = lookAt(now, sky);
  // Never shorter than the head it lies behind (a small screen with large type makes the head tall).
  const h = Math.max(height * 0.9, box);
  const w = (h * SHORE.w) / SHORE.h;
  const left = Math.max(width - w, Math.min(0, width * 0.3 - ((FALLS[0] + FALLS[2]) / 2) * w));
  const shade = cover ? 0.4 : SHADE[phase];
  return (
    <View style={[styles.backdrop, { height: box }]} pointerEvents="none">
      {cover ? (
        <Image source={serverUrl(cover)} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} />
      ) : (
        <Image source={SHORE.looks[look].shore} style={[styles.lake, { left, width: w, height: h }]} contentFit="fill" transition={200} />
      )}
      {/* The sky at the top stays clear; the picture darkens behind the name, the counts and the buttons. */}
      <LinearGradient
        colors={[withAlpha(NIGHT, shade * 0.25), withAlpha(NIGHT, shade), withAlpha(NIGHT, LOW)]}
        locations={[0, 0.36, 0.8]}
        style={StyleSheet.absoluteFill}
      />
      {/* Its lower edge melts into the page (seen when the page is pulled down; else the page's own fade lies on it). */}
      <LinearGradient colors={melt(colors.background)} style={styles.melt} />
    </View>
  );
}

/** A glass button on the picture: a pill with a label, or the round one that holds an icon. */
function GlassButton({ label, onPress, dot, children }: { label: string; onPress: () => void; dot?: boolean; children?: React.ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={children ? 6 : undefined}
      style={({ pressed }) => [children ? null : styles.grow, pressed && styles.pressed]}
    >
      <Glass scheme="dark" radius={(children ? ROUND : PILL) / 2} interactive style={children ? styles.round : styles.pill}>
        {/* In a View so the web paints the content above the glass layers. */}
        <View style={styles.pillIn}>
          {children ?? (
            <AppText numberOfLines={1} style={styles.pillText}>
              {label}
            </AppText>
          )}
          {dot ? <View style={styles.dot} /> : null}
        </View>
      </Glass>
    </Pressable>
  );
}

function Count({ n, label, onPress }: { n: number; label: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'link' : undefined} style={styles.count}>
      <AppText style={styles.countN}>{n}</AppText>
      <AppText variant="small" style={styles.dim}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** Who I am, centred on the picture. A tap on the face or the name opens my page as others see it. */
function Head({ p }: { p: Profile }) {
  const { t } = useTranslation();
  const list = (side: 'followers' | 'following') => router.push({ pathname: '/user/[id]/[side]', params: { id: p.handle, side } });
  return (
    <View style={styles.head}>
      <Pressable
        onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.handle } })}
        accessibilityRole="link"
        accessibilityLabel={t('me.myPage')}
        style={({ pressed }) => [styles.who, pressed && styles.pressed]}
      >
        <View style={styles.face}>
          <Avatar name={p.name} url={p.avatar} size={FACE} />
        </View>
        <View style={styles.nameRow}>
          <AppText variant="h1" numberOfLines={1} style={styles.name}>
            {p.name}
          </AppText>
          {p.official ? (
            <View style={styles.tag}>
              <AppText variant="tiny" style={styles.tagText}>
                {t('people.official')}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="small" style={styles.dim}>
          {t('people.id', { handle: p.handle })}
        </AppText>
        <AppText variant="caption" numberOfLines={2} style={styles.bio}>
          {p.bio || t('people.noBio')}
        </AppText>
      </Pressable>
      <View style={styles.counts}>
        <Count n={p.following} label={t('people.followingCount')} onPress={() => list('following')} />
        <Count n={p.followers} label={t('people.followers')} onPress={() => list('followers')} />
        <Count n={p.likes} label={t('people.likes')} />
      </View>
    </View>
  );
}

/**
 * Me: who I am on a picture, my posts and messages, my collection, and Echo (what it remembers about me and how the
 * AI works for me; Jimmy, 2026-12-30: "关于echo的内容和ai的设置移动到我的里面，不要放在设置里"). The app's own settings
 * are behind the round button at the top right, which is there before the profile is.
 */
export function MeScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const focused = useIsFocused();
  const queryClient = useQueryClient();
  const [unread, setUnread] = useState(0);
  const [now, setNow] = useState(Date.now);
  // How tall the head is (it grows with the bio): the picture ends under it. A guess until it is laid out.
  const [head, setHead] = useState(() => Math.round(height * 0.55));
  const { data: me } = useMyProfile();
  const remembered = useMemory().data?.items.length;
  const sourcesOn = useResearchPrefs((s) => s.enabled.length);

  const load = useCallback(() => {
    // The profile and the collection tiles show the cache at once; each visit refreshes them behind, and the lake's hour.
    setNow(Date.now());
    void queryClient.invalidateQueries({ queryKey: ['people', 'me'] });
    void queryClient.invalidateQueries({ queryKey: ['collection'] });
    void queryClient.invalidateQueries({ queryKey: ['gear'] });
    void queryClient.invalidateQueries({ queryKey: ['memory'] });
    messagesApi.unread().then(setUnread, () => undefined);
  }, [queryClient]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* The other tabs keep the app's status bar; the picture is under it here in both modes. */}
      {focused ? <StatusBar style="light" /> : null}
      <Backdrop cover={me?.cover ?? ''} now={now} box={head + FADE} />
      <ScrollView showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={WHITE} />}>
        <View style={[styles.top, { paddingTop: insets.top + Spacing.sm }]} onLayout={(e) => setHead(Math.round(e.nativeEvent.layout.height))}>
          <View style={styles.bar}>
            <GlassButton label={t('settings.title')} onPress={() => router.push('/settings')}>
              <Settings size={21} color={WHITE} />
            </GlassButton>
          </View>
          {me ? <Head p={me} /> : null}
          <View style={styles.pills}>
            <GlassButton label={t('people.editProfile')} onPress={() => router.push('/me/edit')} />
            <GlassButton label={t('me.myPosts')} onPress={() => router.push('/me/posts')} />
            <GlassButton label={t('messages.title')} onPress={() => router.push('/messages')} dot={unread > 0} />
          </View>
        </View>
        {/* From here down the page is the theme's, light or dark, and covers the picture as it scrolls up. */}
        <LinearGradient colors={melt(colors.background)} style={styles.fade} />
        <View style={[styles.lower, { backgroundColor: colors.background, paddingBottom: tabSpace }]}>
          <AppText variant="h2">{t('me.collection')}</AppText>
          <CollectionTiles />
          <AppText variant="h2" style={styles.section}>
            Echo
          </AppText>
          <RowGroup>
            <RowItem
              icon={<EchoAvatar size={38} />}
              title={t('me.echo.title')}
              subtitle={remembered ? t('me.echo.count', { count: remembered }) : t('me.echo.sub')}
              onPress={() => router.push('/me/echo')}
            />
            <RowItem
              icon={<ListFilter size={18} color={colors.text} />}
              title={t('sources.title')}
              subtitle={t('sources.summary', { count: sourcesOn })}
              onPress={() => router.push('/sources')}
            />
          </RowGroup>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  lake: { position: 'absolute', top: 0 },
  melt: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE },
  top: { paddingHorizontal: Spacing.md, gap: Spacing.md },
  fade: { height: FADE },
  lower: { paddingHorizontal: Spacing.md, gap: Spacing.md },
  bar: { flexDirection: 'row', justifyContent: 'flex-end' },
  head: { alignItems: 'center', gap: Spacing.md + 4, marginTop: -Spacing.md },
  who: { alignSelf: 'stretch', alignItems: 'center', gap: 3 },
  face: { padding: 3, borderWidth: 2, borderColor: 'rgba(255, 255, 255, 0.62)', borderRadius: Radius.full, marginBottom: Spacing.sm },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  name: { flexShrink: 1, fontSize: 30, lineHeight: 36, color: WHITE },
  tag: { backgroundColor: Block.lime, borderRadius: Radius.sm - 2, paddingHorizontal: 7, paddingVertical: 3 },
  tagText: { color: Block.ink },
  dim: { color: DIM },
  bio: { color: DIM, textAlign: 'center' },
  counts: { alignSelf: 'stretch', flexDirection: 'row' },
  count: { flex: 1, alignItems: 'center', gap: 1 },
  countN: { fontFamily: Fonts.black, fontSize: 24, lineHeight: 29, color: WHITE },
  pills: { flexDirection: 'row', gap: Spacing.sm, marginTop: 4 },
  grow: { flex: 1 },
  pill: { height: PILL, justifyContent: 'center' },
  round: { width: ROUND, height: ROUND, justifyContent: 'center' },
  pillIn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: Spacing.sm },
  pillText: { flexShrink: 1, fontFamily: Fonts.bold, fontSize: 13.5, color: WHITE },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Block.coral },
  section: { marginTop: Spacing.sm },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
});
