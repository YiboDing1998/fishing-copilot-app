import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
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
import { coverMap } from './cover-map';
import { GARAGE, type Box } from './data/scenes';
import { WALL_LEVELS } from './data/species-art';
import { useGear } from './queries';
import { useFreeRotation } from './use-free-rotation';
import { TurnButton } from './components/TurnButton';
import { hangOnWall, wallSlots } from './wall-order';

/** The size the wall's slots are laid out at (the pegboards' shape in the render); the preview is this, scaled down. */
const WALL = { w: 512, h: 430 };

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
 * My gear: the garage by the pond, all of it on one screen. Two boat bays side by side, a gear wall behind each. Tap a
 * wall to step up to it (a close view of that wall, both walls when the phone is on its side), tap the wall there to
 * arrange its gear; tap a bay to choose the boat parked in it. Upright and on its side the phone shows its own picture
 * of the same room.
 * Intended limit: two bays and two walls. More boats stay owned but unparked, more gear is in the wall page's list.
 */
export function GarageScreen() {
  const turn = useFreeRotation();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { data, error, refetch } = useGear();
  const [slot, setSlot] = useState<number | null>(null);
  /** The wall stepped up to, or null for the whole garage. */
  const [near, setNear] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const gear = data?.items ?? [];
  const boats = data?.boats ?? [];
  const level = data?.wall.level ?? 1;

  const scene = width > height ? GARAGE.landscape : GARAGE.portrait;
  const view = near === null ? scene : scene.near[near];
  const map = coverMap(width, height, view);
  // Android's back key steps back from the wall first, like the button in the corner.
  useEffect(() => {
    if (near === null) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setNear(null);
      return true;
    });
    return () => sub.remove();
  }, [near]);
  const at = (b: Box) => {
    const r = map(b);
    return { left: r.x, top: r.y, width: r.w, height: r.h };
  };

  return (
    <View style={styles.root}>
      <Image source={view.source} style={StyleSheet.absoluteFill} contentFit="cover" transition={180} />
      {view.walls.map((box, n) => {
        if (!box) return null;
        const frame = at(box);
        return (
          <Pressable
            key={n}
            onPress={() => (near === null ? setNear(n) : router.push({ pathname: '/me/gear-wall', params: { wall: String(n) } }))}
            accessibilityRole="button"
            accessibilityLabel={t('gear.wallTitle', { n: n + 1 })}
            style={[styles.abs, frame]}
          >
            <WallPreview items={gear} wall={n} width={frame.width} height={frame.height} />
          </Pressable>
        );
      })}
      {near === null
        ? scene.slots.map((s, order) => {
            const boat = boats[order];
            return boat ? <Image key={`boat${order}`} source={s.boats[boat.type].source} style={[styles.abs, at(s.boats[boat.type].box)]} contentFit="fill" /> : null;
          })
        : null}
      {near === null
        ? scene.slots.map((s, order) => {
            const boat = boats[order];
            return (
              <Pressable
                key={order}
                onPress={() => setSlot(order)}
                accessibilityRole="button"
                accessibilityLabel={boat ? (boat.brand && boat.model ? `${boat.brand} ${boat.model}` : t(`garage.boat.${boat.type}`)) : t('garage.emptySlot')}
                style={[styles.abs, styles.center, at(s.box)]}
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
            );
          })
        : null}

      <View style={[styles.bar, { paddingTop: insets.top + 8, paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]} pointerEvents="box-none">
        <Pressable onPress={() => (near === null ? router.back() : setNear(null))} style={styles.round} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <ChevronLeft color="#fff" size={24} />
        </Pressable>
        <View style={styles.title} pointerEvents="none">
          <AppText variant="h3" style={styles.white}>
            {t(near === null ? 'garage.title' : 'garage.wallsTitle')}
          </AppText>
          <AppText variant="small" style={styles.dim}>
            {data ? `LV.${level} ${bi(WALL_LEVELS[level - 1] ?? WALL_LEVELS[0])} · ` : ''}
            {t('garage.count', { gear: gear.length, boats: boats.length })}
          </AppText>
        </View>
        <TurnButton turn={turn} style={styles.round} />
        <Pressable onPress={() => setAdding(true)} style={styles.round} accessibilityRole="button" accessibilityLabel={t('gear.add')}>
          <Plus color="#fff" size={22} />
        </Pressable>
      </View>
      <View style={[styles.foot, { bottom: insets.bottom + 20 }]} pointerEvents="none">
        <View style={styles.hint}>
          <AppText variant="small" style={styles.white}>
            {error && !data ? '' : t(near === null ? 'garage.hint' : 'garage.hintNear')}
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
