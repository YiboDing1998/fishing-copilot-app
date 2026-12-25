import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { serverUrl } from '@/services/api/client';
import type { Profile } from '@/services/api/people';
import { Skin, useTheme } from '@/theme';
import { COMMUNITY_OPEN } from '../community/open';
import { hue } from '../community/post-text';
import { Avatar } from './Avatar';

/** The cover when there is no picture: the web app's two-tone gradient from the name. */
export function CoverFill({ p }: { p: Profile }) {
  if (p.cover) return <Image source={serverUrl(p.cover)} style={StyleSheet.absoluteFill} contentFit="cover" />;
  const h = hue(p.name);
  return (
    <LinearGradient
      colors={Skin.dark ? [`hsl(${h}, 45%, 28%)`, `hsl(${(h + 50) % 360}, 40%, 18%)`] : [`hsl(${h}, 75%, 84%)`, `hsl(${(h + 50) % 360}, 80%, 78%)`]}
      start={{ x: 0.2, y: 0 }}
      end={{ x: 0.8, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  );
}

/**
 * Who someone is, as in the web app (people.js): picture with name and ID beside it, badges, bio, counts, then the
 * buttons passed in. `card` is the Profile tab's card; `page` sits under the full-width cover of an angler's page,
 * where tapping the picture shows it large (owner 12/11).
 */
export function ProfileHead({ p, actions, variant = 'card' }: { p: Profile; actions?: React.ReactNode; variant?: 'card' | 'page' }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [viewing, setViewing] = useState(false);
  const page = variant === 'page';
  const list = (side: 'followers' | 'following') => router.push({ pathname: '/user/[id]/[side]', params: { id: p.handle, side, name: p.name } });
  const face = (
    <Pressable
      onPress={() => (page ? setViewing(true) : router.push({ pathname: '/user/[id]', params: { id: p.handle } }))}
      accessibilityRole="button"
      accessibilityLabel={page ? t('people.viewPhoto') : p.name}
      style={[styles.face, { borderColor: page ? colors.background : colors.surface }]}
    >
      <Avatar name={p.name} url={p.avatar} size={page ? 78 : 66} />
    </Pressable>
  );
  const body = (
    <>
      <View style={[styles.who, { marginTop: page ? -46 : -22 }]}>
        {face}
        <View style={styles.names}>
          <AppText numberOfLines={1} style={styles.name}>
            {p.name}
          </AppText>
          <AppText tone="secondary" style={styles.id}>
            ID {p.handle}
          </AppText>
          {p.official ? <Badge label={t('people.official')} /> : null}
          {p.follows_me && !p.me ? <Badge label={t('people.followsYou')} /> : null}
        </View>
      </View>
      {p.bio || !page || p.me ? (
        <AppText tone={p.bio ? 'default' : 'secondary'} style={styles.bio}>
          {p.bio || (page ? t('people.noBioMine') : t('people.noBio'))}
        </AppText>
      ) : null}
      {COMMUNITY_OPEN ? (
        <View style={styles.counts}>
          <Count n={p.following} label={t('people.followingCount')} onPress={() => list('following')} />
          <Count n={p.followers} label={t('people.followers')} onPress={() => list('followers')} />
          <Count n={p.likes} label={t('people.likes')} />
        </View>
      ) : null}
      {actions ? <View style={styles.actions}>{actions}</View> : null}
      <PhotoViewer visible={viewing} name={p.name} url={p.avatar} onClose={() => setViewing(false)} />
    </>
  );
  if (page) return <View style={styles.pageBody}>{body}</View>;
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.cover}>
        <CoverFill p={p} />
      </View>
      <View style={styles.cardBody}>{body}</View>
    </View>
  );
}

/** The picture large on black, the name under it; tap anywhere or × to close (people.js photo()). */
function PhotoViewer({ visible, name, url, onClose }: { visible: boolean; name: string; url?: string | null; onClose: () => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.viewer} onPress={onClose} accessibilityLabel={t('common.close')}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          style={[styles.round, styles.shut, { top: insets.top + 14 }]}
        >
          <X size={22} color="#fff" />
        </Pressable>
        {url ? <Image source={serverUrl(url)} style={styles.big} contentFit="cover" /> : <Avatar name={name} size={220} />}
        <AppText style={styles.viewerName}>{name}</AppText>
      </Pressable>
    </Modal>
  );
}

function Count({ n, label, onPress }: { n: number; label: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={styles.count} accessibilityRole={onPress ? 'link' : undefined}>
      <AppText style={styles.countN}>{n}</AppText>
      <AppText tone="secondary" style={styles.countLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Badge({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.badge, { borderColor: colors.accent }]}>
      <AppText style={[styles.badgeText, { color: colors.accentText }]}>{label}</AppText>
    </View>
  );
}

/** A button on a profile: Edit profile, My page, Message (.pf-btn). */
export function ProfileButton({ label, onPress, primary }: { label: string; onPress: () => void; primary?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        primary ? { backgroundColor: colors.accent, borderColor: colors.accent } : { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <AppText tone={primary ? 'onAccent' : 'default'} style={styles.btnText}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden' },
  cover: { height: 110 },
  cardBody: { paddingHorizontal: 16, paddingBottom: 16 },
  pageBody: { paddingHorizontal: 16 },
  who: { flexDirection: 'row', alignItems: 'flex-end', gap: 14 },
  face: { borderWidth: 3, borderRadius: 999 },
  names: { flex: 1, minWidth: 0, gap: 2, paddingBottom: 6 },
  name: { fontSize: 22, lineHeight: 26, fontWeight: '700' },
  id: { fontSize: 12, lineHeight: 18 },
  bio: { fontSize: 14.5, lineHeight: 23, marginTop: 14 },
  counts: { flexDirection: 'row', gap: 22, marginTop: 16 },
  count: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  countN: { fontSize: 17, fontWeight: '700' },
  countLabel: { fontSize: 13.5 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16, marginBottom: 4 },
  badge: { alignSelf: 'flex-start', marginTop: 3, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 1 },
  badgeText: { fontSize: 11, lineHeight: 17 },
  btn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10, borderWidth: 1, borderRadius: 999 },
  btnText: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
  pressed: { opacity: 0.85 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  big: { width: 320, height: 320, maxWidth: '86%', aspectRatio: 1, borderRadius: 999 },
  viewerName: { color: '#E7EEEA', fontSize: 16, fontWeight: '600' },
  round: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  shut: { position: 'absolute', right: 14 },
});
