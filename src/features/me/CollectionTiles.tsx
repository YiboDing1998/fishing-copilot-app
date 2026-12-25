import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Glass } from '@/components/ui/glass';
import { Block, Fonts, Radius, Spacing } from '@/theme';
import { darkColors } from '@/theme/colors';
import { bi } from '../collection/bi';
import { useCollection, useGear } from '../collection/queries';
import { FishCard } from '../collection/components/FishCard';
import { FISH_PHOTOS } from '../collection/data/species-art';
import { collectorTitle } from '../collection/titles';

const POND = require('../../../assets/pond/thumb.webp');
const GARAGE = require('../../../assets/garage/thumb.webp');

/** My pond, My garage: its picture, the name and a line under it at the bottom left. */
function PictureTile({ source, title, sub, onPress }: { source: number; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={({ pressed }) => [styles.picture, pressed && styles.pressed]}>
      <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" />
      <LinearGradient colors={['rgba(7, 10, 18, 0)', 'rgba(7, 10, 18, 0.82)']} locations={[0.3, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.pictureText}>
        <AppText variant="h3" style={styles.white}>
          {title}
        </AppText>
        <AppText variant="small" numberOfLines={1} style={styles.dim}>
          {sub}
        </AppText>
      </View>
    </Pressable>
  );
}

/**
 * "My collection" on the Me page, which lies on a dark picture in both modes: the fish cards on dark glass, then My
 * pond and My garage as two pictures side by side. The type is fixed white, as on the rest of that page.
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
        onPress={() => router.push('/me/cards')}
        accessibilityRole="button"
        accessibilityLabel={t('cards.title')}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <Glass scheme="dark" radius={Radius.xxl}>
          {/* In a View so the web paints the content above the glass layers. */}
          <View style={styles.dex}>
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
              <AppText variant="h2" style={styles.white}>
                {t('cards.title')}
              </AppText>
              <AppText variant="small" style={styles.dim}>
                LV.{title.level} {bi(title.name)}
              </AppText>
              <AppText style={styles.owned}>
                {owned.length}
                <AppText style={styles.total}>/{cards.length || '–'}</AppText>
              </AppText>
            </View>
          </View>
        </Glass>
      </Pressable>

      <View style={styles.pair}>
        <PictureTile source={POND} title={t('pond.title')} sub={t('me.pondSub', { count: owned.length })} onPress={() => router.push('/me/pond')} />
        <PictureTile source={GARAGE} title={t('garage.title')} sub={t('me.gearSub', { rods, count: gear.length })} onPress={() => router.push('/me/gear')} />
      </View>
      {error && !collection ? <AppText style={styles.bad}>{error.message}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: Spacing.sm + 4 },
  white: { color: '#FFFFFF' },
  dim: { color: 'rgba(255, 255, 255, 0.78)' },
  bad: { color: darkColors.bad },
  dex: { flexDirection: 'row', alignItems: 'center', padding: Spacing.md, gap: Spacing.md },
  fan: { position: 'relative' },
  fanCard: { position: 'absolute', top: 4 },
  fanEmpty: { borderRadius: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255, 255, 255, 0.6)', alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: 2 },
  owned: { fontFamily: Fonts.black, fontSize: 34, lineHeight: 40, color: Block.lime, marginTop: 4 },
  total: { fontFamily: Fonts.bold, fontSize: 17, color: 'rgba(255, 255, 255, 0.78)' },
  pair: { flexDirection: 'row', gap: Spacing.sm + 4 },
  picture: {
    flex: 1,
    aspectRatio: 1.24,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  pictureText: { padding: 12, gap: 1 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
});
