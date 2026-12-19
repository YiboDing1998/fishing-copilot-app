import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ChevronLeft, Plus } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { ErrorView } from '@/components/ui/state-views';
import type { GearItem } from '@/services/api/gear';
import { bi } from './bi';
import { AddGearSheet } from './components/AddGearSheet';
import { BoatSheet } from './components/BoatSheet';
import { GearArt } from './components/GearArt';
import { GARAGE, type Box } from './data/scenes';
import { WALL_LEVELS } from './data/species-art';
import { useGear } from './queries';
import { useFreeRotation } from './use-free-rotation';
import { hangOnWall, wallSlots } from './wall-order';

/** The size the wall's slots are laid out at (the pegboards' shape in the render); the preview is this, scaled down. */
const WALL = { w: 384, h: 430 };

/** What hangs on one wall, drawn small onto its pegboard in the garage. */
function WallPreview({ items, wall, width, height }: { items: GearItem[]; wall: number; width: number; height: number }) {
  const slots = useMemo(() => wallSlots(WALL.w, WALL.h), []);
  return (
    <View
      pointerEvents="none"
      style={{ width: WALL.w, height: WALL.h, transformOrigin: 'left top', transform: [{ scaleX: width / WALL.w }, { scaleY: height / WALL.h }] }}
    >
      {hangOnWall(items, slots, wall).map(({ item, slot }) => (
        <View key={item.id} style={{ position: 'absolute', left: slot.x, top: slot.y }}>
          <GearArt kind={item.kind} id={item.id} width={slot.w} height={slot.h} />
        </View>
      ))}
    </View>
  );
}

/**
 * My gear: the garage by the pond, seen from its doorway. Three boat slots with a gear wall behind each. Tap a wall to
 * arrange its gear, tap a slot to choose the boat parked there. Upright, swipe sideways to look along the garage;
 * turned on its side the phone shows it all.
 * Intended limit: three slots and three walls. More boats stay owned but unparked, more gear is in the wall page's list.
 */
export function GarageScreen() {
  useFreeRotation();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { data, error, refetch } = useGear();
  const [slot, setSlot] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const gear = data?.items ?? [];
  const boats = data?.boats ?? [];
  const level = data?.wall.level ?? 1;

  // The render fills the screen's height and scrolls sideways; on a wider screen it fills the width, cut round the boats.
  const scale = Math.max(height / GARAGE.h, width / GARAGE.w);
  const pw = GARAGE.w * scale;
  const ph = GARAGE.h * scale;
  const at = (b: Box) => ({ left: b[0] * pw, top: b[1] * ph, width: (b[2] - b[0]) * pw, height: (b[3] - b[1]) * ph });

  return (
    <View style={styles.root}>
      <ScrollView horizontal bounces={false} showsHorizontalScrollIndicator={false} contentOffset={{ x: (pw - width) / 2, y: 0 }}>
        <View style={{ width: pw, height, overflow: 'hidden' }}>
          <View style={{ width: pw, height: ph, marginTop: (height - ph) * GARAGE.focusY }}>
            <Image source={GARAGE.source} style={StyleSheet.absoluteFill} contentFit="fill" />
            {GARAGE.walls.map((box, n) => {
              const frame = at(box);
              return (
                <Pressable
                  key={n}
                  onPress={() => router.push({ pathname: '/me/gear-wall', params: { wall: String(n) } })}
                  accessibilityRole="button"
                  accessibilityLabel={t('gear.wallTitle', { n: n + 1 })}
                  style={[styles.abs, frame]}
                >
                  <WallPreview items={gear} wall={n} width={frame.width} height={frame.height} />
                </Pressable>
              );
            })}
            {GARAGE.slots.map((s, order) => {
              const boat = boats[order];
              const frame = at(s.box);
              return (
                <React.Fragment key={order}>
                  {boat ? <Image source={s.boats[boat.type].source} style={[styles.abs, at(s.boats[boat.type].box)]} contentFit="fill" /> : null}
                  <Pressable
                    onPress={() => setSlot(order)}
                    accessibilityRole="button"
                    accessibilityLabel={boat ? boat.name : t('garage.emptySlot')}
                    style={[styles.abs, styles.center, frame]}
                  >
                    {boat ? null : (
                      <View style={styles.empty}>
                        <Plus color="#fff" size={18} />
                        <AppText variant="small" style={styles.white}>
                          {t('garage.emptySlot')}
                        </AppText>
                      </View>
                    )}
                  </Pressable>
                </React.Fragment>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.bar, { paddingTop: insets.top + 8, paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]} pointerEvents="box-none">
        <Pressable onPress={() => router.back()} style={styles.round} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <ChevronLeft color="#fff" size={24} />
        </Pressable>
        <View style={styles.title} pointerEvents="none">
          <AppText variant="h3" style={styles.white}>
            {t('garage.title')}
          </AppText>
          <AppText variant="small" style={styles.dim}>
            {data ? `LV.${level} ${bi(WALL_LEVELS[level - 1] ?? WALL_LEVELS[0])} · ` : ''}
            {t('garage.count', { gear: gear.length, boats: boats.length })}
          </AppText>
        </View>
        <Pressable onPress={() => setAdding(true)} style={styles.round} accessibilityRole="button" accessibilityLabel={t('gear.add')}>
          <Plus color="#fff" size={22} />
        </Pressable>
      </View>
      <View style={[styles.foot, { bottom: insets.bottom + 20 }]} pointerEvents="none">
        <View style={styles.hint}>
          <AppText variant="small" style={styles.white}>
            {error && !data ? '' : t(pw > width + 1 ? 'garage.hintSwipe' : 'garage.hint')}
          </AppText>
        </View>
      </View>
      {error && !data ? (
        <View style={styles.error}>
          <ErrorView message={error.message} onRetry={() => void refetch()} />
        </View>
      ) : null}
      <BoatSheet index={slot} boats={boats} onClose={() => setSlot(null)} />
      <AddGearSheet
        visible={adding}
        onClose={() => setAdding(false)}
        onSaved={() => {
          setAdding(false);
          void refetch();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b0907' },
  abs: { position: 'absolute' },
  center: { alignItems: 'center', justifyContent: 'center' },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.55)',
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  bar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, alignItems: 'center' },
  white: { color: '#fff' },
  dim: { color: 'rgba(255,255,255,0.75)' },
  foot: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 8 },
  hint: { backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  error: { position: 'absolute', left: 16, right: 16, top: '40%', backgroundColor: 'rgba(11,19,20,0.9)', borderRadius: 16 },
});
