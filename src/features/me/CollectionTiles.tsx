import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Block, Fonts, Radius, Spacing } from '@/theme';
import { bi } from '../collection/bi';
import { useCollection, useGear } from '../collection/queries';
import { FishCard } from '../collection/components/FishCard';
import { GearWallView } from '../collection/components/GearWallView';
import { FISH_PHOTOS } from '../collection/data/species-art';
import { collectorTitle } from '../collection/titles';

const THUMB = require('../../../assets/pond/thumb.webp');

/** The arrow at a tile's right edge: white on the cobalt tile, ink on the coral one. */
function Go({ on }: { on: 'cobalt' | 'coral' }) {
  return (
    <View style={[styles.go, { backgroundColor: on === 'cobalt' ? '#FFFFFF' : Block.ink }]}>
      <ChevronRight size={18} color={on === 'cobalt' ? Block.ink : '#FFFFFF'} strokeWidth={3} />
    </View>
  );
}

/**
 * "My collection" on the Me page: My pond (its picture), Fish cards (a cobalt block) and My gear (a coral block).
 * The blocks are the same in light and dark, so the type on them is fixed: white on cobalt, ink on coral.
 */
export function CollectionTiles() {
  const { t } = useTranslation();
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

  return (
    <View style={styles.stack}>
      <Pressable
        onPress={() => router.push('/me/pond')}
        accessibilityRole="button"
        accessibilityLabel={t('pond.title')}
        style={[styles.tile, styles.pond]}
      >
        <Image source={THUMB} style={StyleSheet.absoluteFill} contentFit="cover" />
        <View style={styles.tag}>
          <AppText variant="tiny" style={styles.white}>
            MY POND
          </AppText>
        </View>
        <View style={styles.pondText}>
          <View style={styles.pondLabel}>
            <AppText variant="h2" style={styles.white}>
              {t('pond.title')}
            </AppText>
            <AppText variant="small" style={styles.dim}>
              {t('me.pondSub', { count: owned.length })}
            </AppText>
          </View>
          <View style={styles.enter}>
            <AppText style={styles.enterText}>{t('me.enter')}</AppText>
            <ChevronRight size={15} color={Block.ink} strokeWidth={3} />
          </View>
        </View>
      </Pressable>

      <Pressable
        onPress={() => router.push('/me/cards')}
        accessibilityRole="button"
        accessibilityLabel={t('cards.title')}
        style={[styles.tile, styles.dex]}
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
            <View style={[styles.fanEmpty, { width: fanW, height: (fanW * 88) / 63 }]}>
              <AppText style={styles.white}>?</AppText>
            </View>
          ) : null}
        </View>
        <View style={styles.flex}>
          <AppText variant="tiny" style={styles.lime}>
            COLLECTION
          </AppText>
          <AppText variant="h2" style={styles.white}>
            {t('cards.title')}
          </AppText>
          <AppText variant="small" style={styles.dim}>
            LV.{title.level} {bi(title.name)} · {owned.length}/{cards.length || '–'}
          </AppText>
          <View style={styles.bar}>
            <View style={{ width: `${cards.length ? (owned.length / cards.length) * 100 : 0}%`, height: '100%', backgroundColor: Block.lime }} />
          </View>
        </View>
        <Go on="cobalt" />
      </Pressable>

      <Pressable
        onPress={() => router.push('/me/gear')}
        accessibilityRole="button"
        accessibilityLabel={t('gear.title')}
        style={[styles.tile, styles.gear]}
      >
        <View style={styles.gearHead}>
          <View style={styles.flex}>
            <AppText variant="tiny" style={styles.ink}>
              MY GEAR
            </AppText>
            <AppText variant="h2" style={styles.ink}>
              {t('gear.title')}
            </AppText>
          </View>
          <AppText variant="small" style={[styles.ink, styles.strong]}>
            {t('me.gearSub', { rods, count: gear.length })}
          </AppText>
          <Go on="coral" />
        </View>
        <GearWallView items={gear} mini />
      </Pressable>
      {error && !collection ? <AppText tone="bad">{error.message}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.sm },
  tile: { borderRadius: Radius.xl, overflow: 'hidden' },
  pond: { height: 176, justifyContent: 'flex-end' },
  tag: { position: 'absolute', top: 12, left: 12, backgroundColor: Block.ink, borderRadius: Radius.sm - 2, paddingHorizontal: 8, paddingVertical: 4 },
  pondText: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', padding: 12, gap: Spacing.sm },
  // The pond's name sits on an ink label, not on a darkened photo.
  pondLabel: { flexShrink: 1, backgroundColor: Block.ink, borderRadius: Radius.md, paddingHorizontal: 12, paddingVertical: 8, gap: 1 },
  white: { color: '#FFFFFF' },
  dim: { color: 'rgba(255, 255, 255, 0.82)' },
  lime: { color: Block.lime },
  ink: { color: Block.ink },
  strong: { fontFamily: Fonts.bold },
  enter: { flexDirection: 'row', alignItems: 'center', gap: 2, backgroundColor: Block.lime, borderRadius: Radius.md, borderWidth: 2.5, borderColor: Block.ink, paddingLeft: 12, paddingRight: 8, paddingVertical: 6 },
  enterText: { fontFamily: Fonts.black, fontSize: 13.5, color: Block.ink },
  dex: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, gap: Spacing.md, backgroundColor: Block.cobalt },
  fan: { position: 'relative' },
  fanCard: { position: 'absolute', top: 4 },
  fanEmpty: { borderRadius: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255, 255, 255, 0.6)', alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 7, backgroundColor: 'rgba(255, 255, 255, 0.28)' },
  go: { width: 34, height: 34, borderRadius: Radius.md - 2, alignItems: 'center', justifyContent: 'center' },
  gear: { padding: Spacing.md, gap: Spacing.sm + 4, backgroundColor: Block.coral },
  gearHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
