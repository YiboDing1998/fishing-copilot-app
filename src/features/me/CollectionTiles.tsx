import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Radius, Spacing, useTheme } from '@/theme';
import { bi } from '../collection/bi';
import { useCollection, useGear } from '../collection/queries';
import { FishCard } from '../collection/components/FishCard';
import { GearWallView } from '../collection/components/GearWallView';
import { FISH_PHOTOS } from '../collection/data/species-art';
import { collectorTitle } from '../collection/titles';

const THUMB = require('../../../assets/pond/thumb.webp');

function Go({ round }: { round?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.go, { backgroundColor: colors.accent }, round && styles.goRound]}>
      <ChevronRight size={18} color={colors.onAccent} />
    </View>
  );
}

/** "My collection" on the Me page: My pond, Fish cards and My gear. */
export function CollectionTiles() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const { data: collection, error } = useCollection();
  const gear = useGear().data?.items ?? [];
  const cards = collection?.cards ?? [];
  const owned = cards.filter((c) => c.owned);
  const title = collectorTitle(owned.length);
  // Fan: up to three caught cards, ones with photos first, rarest first.
  const order = { R: 0, SR: 1, SSR: 2, UR: 3 };
  const fan = [...owned]
    .sort((a, b) => Number(!!FISH_PHOTOS[b.species.code]) - Number(!!FISH_PHOTOS[a.species.code]) || order[b.species.rarity] - order[a.species.rarity])
    .slice(0, 3);
  const fanW = Math.min(78, width * 0.2);
  const rods = gear.filter((g) => g.kind === 'rod').length;
  const surface = { backgroundColor: colors.surface, borderColor: colors.border };

  return (
    <View style={styles.stack}>
      <Pressable
        onPress={() => router.push('/me/pond')}
        accessibilityRole="button"
        accessibilityLabel={t('pond.title')}
        style={[styles.tile, styles.pond, surface]}
      >
        <Image source={THUMB} style={StyleSheet.absoluteFill} contentFit="cover" />
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']} style={StyleSheet.absoluteFill} />
        <View style={styles.tag}>
          <AppText variant="tiny" style={styles.white}>
            MY POND
          </AppText>
        </View>
        <View style={styles.pondText}>
          <View style={styles.flex}>
            <AppText variant="h2" style={styles.white}>
              {t('pond.title')}
            </AppText>
            <AppText variant="small" style={styles.dim}>
              {t('me.pondSub', { count: owned.length })}
            </AppText>
          </View>
          <View style={[styles.enter, { backgroundColor: colors.accent }]}>
            <AppText variant="caption" tone="onAccent">
              {t('me.enter')} ›
            </AppText>
          </View>
        </View>
      </Pressable>

      <Pressable
        onPress={() => router.push('/me/cards')}
        accessibilityRole="button"
        accessibilityLabel={t('cards.title')}
        style={[styles.tile, styles.dex, surface]}
      >
        <View style={[styles.fan, { width: fanW * 2.1, height: (fanW * 88) / 63 + 10 }]}>
          {fan.map((c, i) => (
            <View
              key={c.species.code}
              style={[styles.fanCard, { left: i * fanW * 0.55, transform: [{ rotate: `${(i - 1) * 9}deg` }], zIndex: i === 1 ? 3 : 1 }]}
            >
              <FishCard card={c} width={fanW} compact />
            </View>
          ))}
          {!fan.length ? (
            <View style={[styles.fanEmpty, { width: fanW, height: (fanW * 88) / 63, borderColor: colors.border }]}>
              <AppText tone="secondary">?</AppText>
            </View>
          ) : null}
        </View>
        <View style={styles.flex}>
          <AppText variant="tiny" tone="accent">
            COLLECTION
          </AppText>
          <AppText variant="h2">{t('cards.title')}</AppText>
          <AppText variant="small" tone="secondary">
            LV.{title.level} {bi(title.name)} · {owned.length}/{cards.length || '–'}
          </AppText>
          <View style={[styles.bar, { backgroundColor: colors.surfaceRaised }]}>
            <View style={{ width: `${cards.length ? (owned.length / cards.length) * 100 : 0}%`, height: '100%', backgroundColor: colors.accent }} />
          </View>
        </View>
        <Go round />
      </Pressable>

      <Pressable
        onPress={() => router.push('/me/gear')}
        accessibilityRole="button"
        accessibilityLabel={t('gear.title')}
        style={[styles.tile, styles.gear, surface]}
      >
        <View style={styles.gearHead}>
          <View style={styles.flex}>
            <AppText variant="tiny" tone="accent">
              MY GEAR
            </AppText>
            <AppText variant="h2">{t('gear.title')}</AppText>
          </View>
          <AppText variant="small" tone="secondary">
            {t('me.gearSub', { rods, count: gear.length })}
          </AppText>
          <Go round />
        </View>
        <GearWallView items={gear} mini />
      </Pressable>
      {error && !collection ? <AppText tone="bad">{error.message}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.sm + 4 },
  tile: { borderRadius: Radius.xl, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  pond: { height: 170, justifyContent: 'flex-end' },
  tag: { position: 'absolute', top: 12, left: 12, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  pondText: { flexDirection: 'row', alignItems: 'flex-end', padding: Spacing.md, gap: Spacing.sm },
  white: { color: '#fff' },
  dim: { color: 'rgba(255,255,255,0.8)' },
  enter: { borderRadius: Radius.full, paddingHorizontal: 12, paddingVertical: 6 },
  dex: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, gap: Spacing.md },
  fan: { position: 'relative' },
  fanCard: { position: 'absolute', top: 4 },
  fanEmpty: { borderRadius: 8, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  bar: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 6 },
  go: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  goRound: { borderRadius: 15 },
  gear: { padding: Spacing.md, gap: Spacing.sm + 4 },
  gearHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
