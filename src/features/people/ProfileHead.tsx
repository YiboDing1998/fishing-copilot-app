import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { TOOL_BUTTON_SIZE } from '@/components/ui/tool-button';
import { serverUrl } from '@/services/api/client';
import type { Profile } from '@/services/api/people';
import { Block, Fonts, Radius, Spacing, useTheme } from '@/theme';
import { hue } from '../community/post-text';
import { Avatar } from './Avatar';

// Without a cover photo the top is one of the look's colour blocks, the same one for the same person.
const COVERS = [Block.cobalt, Block.lime, Block.pink, Block.peri, Block.coral];

type Props = {
  p: Profile;
  actions?: React.ReactNode;
  /** One tool at the top right of the white part, under the cover (Settings on Me). */
  corner?: React.ReactNode;
};

/** The top of a profile: cover, avatar, name, ID, badges, bio, counts, then the buttons passed in. */
export function ProfileHead({ p, actions, corner }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const cover = COVERS[hue(p.handle || p.name) % COVERS.length];
  const list = (side: 'followers' | 'following') => router.push({ pathname: '/user/[id]/[side]', params: { id: p.handle, side } });
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.cover}>
        {p.cover ? (
          <Image source={serverUrl(p.cover)} style={StyleSheet.absoluteFill} contentFit="cover" />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: cover }]} />
        )}
      </View>
      <View style={styles.body}>
        {corner ? <View style={styles.corner}>{corner}</View> : null}
        <View style={[styles.face, { borderColor: colors.surface }]}>
          <Avatar name={p.name} url={p.avatar} size={68} />
        </View>
        <View style={[styles.nameRow, corner ? styles.besideCorner : null]}>
          <AppText variant="h2" numberOfLines={1} style={styles.shrink}>
            {p.name}
          </AppText>
          {p.official ? <Pill label={t('people.official')} accent /> : null}
          {p.follows_me && !p.me ? <Pill label={t('people.followsYou')} /> : null}
        </View>
        <AppText variant="small" tone="secondary">
          {t('people.id', { handle: p.handle })}
        </AppText>
        <AppText variant="caption" tone={p.bio ? 'default' : 'secondary'}>
          {p.bio || t('people.noBio')}
        </AppText>
        <View style={styles.counts}>
          <Count n={p.following} label={t('people.followingCount')} onPress={() => list('following')} />
          <Count n={p.followers} label={t('people.followers')} onPress={() => list('followers')} />
          <Count n={p.likes} label={t('people.likes')} />
        </View>
        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </View>
    </View>
  );
}

function Count({ n, label, onPress }: { n: number; label: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={styles.count} accessibilityRole={onPress ? 'link' : undefined}>
      <AppText variant="h3" style={styles.countN}>
        {n}
      </AppText>
      <AppText variant="small" tone="secondary">
        {label}
      </AppText>
    </Pressable>
  );
}

function Pill({ label, accent }: { label: string; accent?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: accent ? colors.accent : colors.surfaceRaised }]}>
      <AppText variant="tiny" tone={accent ? 'onAccent' : 'secondary'}>
        {label}
      </AppText>
    </View>
  );
}

/** A full-width-ish button on a profile: Edit profile, My page, Message. */
export function ProfileButton({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        primary ? { backgroundColor: colors.primary, borderColor: colors.primary } : { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <AppText style={[styles.btnText, { color: primary ? colors.onPrimary : colors.text }]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.xl, overflow: 'hidden' },
  cover: { height: 96 },
  body: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.md, gap: 4 },
  face: { marginTop: -38, alignSelf: 'flex-start', borderWidth: 3, borderRadius: 40 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  corner: { position: 'absolute', top: Spacing.sm + 2, right: Spacing.md, zIndex: 1 },
  // The corner tool reaches down beside the name, so a long name stops short of it.
  besideCorner: { paddingRight: TOOL_BUTTON_SIZE + Spacing.sm },
  shrink: { flexShrink: 1 },
  counts: { flexDirection: 'row', gap: Spacing.lg, marginTop: 8 },
  count: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  countN: { fontSize: 18 },
  actions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  pill: { borderRadius: Radius.sm - 2, paddingHorizontal: 7, paddingVertical: 3 },
  btn: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderWidth: 1.5, borderRadius: Radius.md },
  btnText: { fontFamily: Fonts.bold, fontSize: 13.5 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
});
