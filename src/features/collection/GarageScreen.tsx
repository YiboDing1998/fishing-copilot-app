import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, List, Plus } from 'lucide-react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { ErrorView } from '@/components/ui/state-views';
import { bi } from './bi';
import { AddGearSheet } from './components/AddGearSheet';
import { BoatSheet } from './components/BoatSheet';
import { TurnButton } from './components/TurnButton';
import { WallOnPicture } from './components/WallOnPicture';
import { GARAGE, type Box } from './data/scenes';
import { WALL_LEVELS } from './data/species-art';
import { useTheme } from '@/theme';
import { useGear } from './queries';
import { inQuad } from './quad';
import { useFreeRotation } from './use-free-rotation';
import { Pinned } from './components/Pinned';
import { WallTiles } from './components/WallTiles';
import { usePanZoom } from './use-pan-zoom';

/** Where the garage picture sits when the page opens: the back wall with both of its gear walls in the middle. */
const REST = { x: 0.5, y: 0.35 };
/** What lies round the picture when it is pinched smaller than the screen; its top and bottom edges fade into it. */
const DARK = '#0b0907';

type Rect = { x: number; y: number; w: number; h: number };
const place = ([x0, y0, x1, y1]: Box, p: Rect) => ({ left: p.x + x0 * p.w, top: p.y + y0 * p.h, width: (x1 - x0) * p.w, height: (y1 - y0) * p.h });

/**
 * My gear: the garage by the pond, seen from its doorway. One wide picture, larger than the screen: drag to look along
 * the walls, pinch to zoom in (`usePanZoom`). Two boat bays, two gear walls on the back wall and one on each side wall.
 * Tap a wall to step up to it (a close view of that wall), tap the wall there to arrange its gear; tap a bay to choose
 * the boat parked in it. The list in the corner is everything owned in plain rows (`GearListScreen`); the plus adds gear.
 * Intended limit: two bays and four walls. More boats stay owned but unparked, more gear is only in the gear list.
 */
export function GarageScreen() {
  const turn = useFreeRotation();
  const { t } = useTranslation();
  const { colors } = useTheme();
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

  // The picture at zoom 1: as small as still covers the screen.
  const fit = Math.max(width / GARAGE.w, height / GARAGE.h);
  const plate = useMemo(() => ({ x: 0, y: 0, w: GARAGE.w * fit, h: GARAGE.h * fit }), [fit]);
  const screen = useMemo(() => ({ w: width, h: height }), [width, height]);
  // Held upright the phone shows about a third of the picture's width. It can be pinched smaller, until the whole
  // garage with its four gear walls is on the screen (Jimmy 2026-12-22); sideways it already is.
  // There it is a band under the title, and the four walls are laid out large in the room below it (`WallTiles`).
  const min = Math.min(1, width / plate.w);
  const park = insets.top + 76;
  const view = usePanZoom(screen, plate, REST, min, park);
  const fadeStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (1 - view.zoom.get()) * 4)) }));
  const tiles = { top: park + plate.h * min + 10, width, height: height - (park + plate.h * min + 10) - (insets.bottom + 96) };
  // The tiles come up as the picture nears its smallest (1), and take touches once it is there (2).
  const tilesStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (min * 1.3 - view.zoom.get()) / (min * 0.25))) }));
  const [small, setSmall] = useState(0);
  // The tile that was tapped: the first tap picks a wall, a tap on the picked one opens it.
  const [picked, setPicked] = useState<number | null>(null);
  // While the tiles are up, the plus adds to the picked wall.
  const onto = small > 0 && tiles.height > 160 ? picked : null;
  useAnimatedReaction(
    () => (min === 1 || view.zoom.get() >= min * 1.3 ? 0 : view.zoom.get() >= min * 1.08 ? 1 : 2),
    (now, was) => {
      if (now !== was) runOnJS(setSmall)(now);
    },
    [min],
  );
  // The close view of a wall is a picture of its own, laid over the garage so the garage stays where it was dragged to.
  const close = near === null ? null : GARAGE.near[width > height ? 'landscape' : 'portrait'][near];
  const closeFit = close ? Math.max(width / close.w, height / close.h) : 0;
  const closeAt = close ? { x: (width - close.w * closeFit) / 2, y: (height - close.h * closeFit) / 2, w: close.w * closeFit, h: close.h * closeFit } : plate;

  // Android's back key steps back from the wall first, like the button in the corner.
  useEffect(() => {
    if (near === null) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setNear(null);
      return true;
    });
    return () => sub.remove();
  }, [near]);

  /** A press in a wall's box: on the wall itself, step up to it; in a corner the slanted wall leaves free, it is for the bay behind. */
  const pressWall = (n: number, e: GestureResponderEvent) => {
    const at = view.spot(e.nativeEvent.pageX, e.nativeEvent.pageY);
    const x = at.x / plate.w;
    const y = at.y / plate.h;
    if (inQuad(GARAGE.walls[n], x, y)) return setNear(n);
    const bay = GARAGE.slots.findIndex(({ box }) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]);
    if (bay >= 0) setSlot(bay);
  };

  return (
    <View style={styles.root}>
      {/* Drag and pinch are taken anywhere on the screen, so the small picture can be pinched open from the room round it. */}
      <View style={StyleSheet.absoluteFill} {...view.handlers} pointerEvents={close ? 'none' : 'auto'} aria-hidden={close !== null}>
        {small > 0 && tiles.height > 160 ? (
          <Animated.View style={[StyleSheet.absoluteFill, tilesStyle]} pointerEvents={small === 2 ? 'box-none' : 'none'}>
            <WallTiles
              items={gear}
              box={tiles}
              picked={picked}
              onPress={(n) => (n === picked ? router.push({ pathname: '/me/gear-wall', params: { wall: String(n) } }) : setPicked(n))}
            />
          </Animated.View>
        ) : null}
        <Animated.View style={[styles.plate, { width: plate.w, height: plate.h }, view.style]}>
          <Image source={GARAGE.source} style={StyleSheet.absoluteFill} contentFit="fill" />
          {GARAGE.draw.map((order) => {
            const boat = boats[order];
            const sprite = boat ? GARAGE.slots[order].boats[boat.type] : null;
            return sprite ? <Image key={order} source={sprite.source} style={[styles.abs, place(sprite.box, plate)]} contentFit="fill" /> : null;
          })}
          {GARAGE.slots.map((s, order) => {
            const boat = boats[order];
            return (
              <Pressable
                key={order}
                onPress={() => setSlot(order)}
                accessibilityRole="button"
                accessibilityLabel={boat ? (boat.brand && boat.model ? `${boat.brand} ${boat.model}` : t(`garage.boat.${boat.type}`)) : t('garage.emptySlot')}
                style={[styles.abs, place(s.box, plate)]}
              />
            );
          })}
          {GARAGE.walls.map((quad, n) => (
            <WallOnPicture
              key={n}
              items={gear}
              wall={n}
              quad={quad}
              picture={plate}
              label={t('gear.wallTitle', { n: n + 1 })}
              onPress={(e) => pressWall(n, e)}
            />
          ))}
          {/* Pinched smaller than the screen, the picture has no hard edge: its top and bottom fade into the dark round it. */}
          <Animated.View style={[StyleSheet.absoluteFill, fadeStyle]} pointerEvents="none">
            <LinearGradient colors={[DARK, 'rgba(11,9,7,0)']} style={[styles.abs, { left: 0, right: 0, top: -1, height: plate.h * 0.2 }]} />
            <LinearGradient colors={['rgba(11,9,7,0)', DARK]} style={[styles.abs, { left: 0, right: 0, bottom: -1, height: plate.h * 0.2 }]} />
          </Animated.View>
        </Animated.View>
      </View>
      {/* An empty bay's label, over the picture so it stays sharp at any zoom. */}
      {close
        ? null
        : GARAGE.slots.map((s, order) =>
            boats[order] ? null : (
              <Pinned key={order} view={view} at={{ x: plate.x + ((s.box[0] + s.box[2]) / 2) * plate.w, y: plate.y + ((s.box[1] + s.box[3]) / 2) * plate.h }}>
                <View style={styles.empty}>
                  <Plus color="#fff" size={18} />
                  <AppText variant="small" style={styles.white}>
                    {t('garage.emptySlot')}
                  </AppText>
                </View>
              </Pinned>
            ),
          )}
      {close ? (
        <View style={[StyleSheet.absoluteFill, styles.root]}>
          <Image source={close.source} style={StyleSheet.absoluteFill} contentFit="cover" transition={180} />
          {close.walls.map((quad, n) =>
            quad ? (
              <WallOnPicture
                key={n}
                items={gear}
                wall={n}
                quad={quad}
                picture={closeAt}
                label={t('gear.wallTitle', { n: n + 1 })}
                onPress={() => router.push({ pathname: '/me/gear-wall', params: { wall: String(n) } })}
              />
            ) : null,
          )}
        </View>
      ) : null}

      <View style={[styles.bar, { paddingTop: insets.top + 8, paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]} pointerEvents="box-none">
        <Pressable
          onPress={() => (near === null ? router.back() : setNear(null))}
          style={styles.round}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <ChevronLeft color="#fff" size={24} />
        </Pressable>
        <View style={styles.title} pointerEvents="none">
          <View style={styles.plaque}>
            <AppText variant="h3" style={styles.white}>
              {t(near === null ? 'garage.title' : 'garage.wallsTitle')}
            </AppText>
            <AppText variant="small" style={styles.dim}>
              {data ? `LV.${level} ${bi(WALL_LEVELS[level - 1] ?? WALL_LEVELS[0])} · ` : ''}
              {t('garage.count', { gear: gear.length, boats: boats.length })}
            </AppText>
          </View>
        </View>
        <TurnButton turn={turn} style={styles.round} />
        <Pressable onPress={() => router.push('/me/gear-list')} style={styles.round} accessibilityRole="button" accessibilityLabel={t('gear.listTitle')}>
          <List color="#fff" size={22} />
        </Pressable>
      </View>
      <View style={[styles.foot, { bottom: insets.bottom + 20 }]} pointerEvents="none">
        <View style={styles.hint}>
          <AppText variant="small" style={styles.white}>
            {error && !data ? '' : t(near === null ? 'garage.hint' : 'garage.hintNear')}
          </AppText>
        </View>
      </View>
      <Pressable
        onPress={() => setAdding(true)}
        style={[styles.add, { backgroundColor: colors.accent, right: insets.right + 16, bottom: insets.bottom + 20 }]}
        accessibilityRole="button"
        accessibilityLabel={t('gear.add')}
      >
        <Plus color={colors.onAccent} size={26} />
      </Pressable>
      {error && !data ? (
        <View style={styles.error}>
          <ErrorView message={error.message} onRetry={() => void refetch()} />
        </View>
      ) : null}
      <BoatSheet index={slot} boats={boats} onClose={() => setSlot(null)} />
      <AddGearSheet
        visible={adding}
        onto={onto === null ? undefined : { wall: onto, items: gear }}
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
  root: { flex: 1, backgroundColor: DARK },
  abs: { position: 'absolute' },
  plate: { position: 'absolute', left: 0, top: 0, transformOrigin: 'left top' },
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
  // The title lies on the picture, over lamps and pale boards when it is dragged: the same dark glass as the buttons keeps it readable.
  plaque: { alignItems: 'center', paddingHorizontal: 14, paddingVertical: 5, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.38)' },
  dim: { color: 'rgba(255,255,255,0.75)' },
  // The hint keeps clear of the add button in the corner (it wraps on a narrow phone instead of running under it).
  foot: { position: 'absolute', left: 84, right: 84, alignItems: 'center' },
  add: {
    position: 'absolute',
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 6,
  },
  hint: { backgroundColor: 'rgba(0,0,0,0.4)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  error: { position: 'absolute', left: 16, right: 16, top: '40%', backgroundColor: 'rgba(11,19,20,0.9)', borderRadius: 16 },
});
