import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ArrowDown, ArrowUp, ChevronLeft, Sailboat } from 'lucide-react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { ErrorView } from '@/components/ui/state-views';
import { useCollection, useSky } from './queries';
import { Birds } from './components/Birds';
import { CardModal } from './components/CardModal';
import { Falling } from './components/Falling';
import { SurfaceFish } from './components/SurfaceFish';
import { SwimmingFish } from './components/SwimmingFish';
import { TurnButton } from './components/TurnButton';
import { SHORE, type Box, type FishRoute } from './data/scenes';
import { lookAt, type Phase } from './sky';
import { useFreeRotation } from './use-free-rotation';
import { usePanZoom } from './use-pan-zoom';

// One picture under water for every hour (deliberately simple: it is not rendered again per time of day); this much
// dark water over it stands for the light that is missing.
const DIM: Record<Phase, number> = { dawn: 0.22, day: 0, dusk: 0.25, night: 0.58 };
// How well the light lets the fish under the surface be seen from the shore.
const SEEN: Record<Phase, number> = { dawn: 0.5, day: 0.6, dusk: 0.5, night: 0.3 };
// How strongly the moving ripples, and the birds, show in that light.
const RIPPLES: Record<Phase, number> = { dawn: 0.6, day: 1, dusk: 0.6, night: 0.15 };
const BIRDS: Record<Phase, number> = { dawn: 0.75, day: 0.85, dusk: 0.7, night: 0 };
const FADE = { duration: 1500, effect: 'cross-dissolve' } as const;
// Where the picture sits before it is moved: centred left to right; top to bottom a little above the middle, so a
// phone on its side shows the peaks and still the garage.
const REST = { x: 0.5, y: 0.35 };
// Under water the picture opens on its middle: the reef and the arch ahead, the surface overhead.
const UNDER_REST = { x: 0.5, y: 0.5 };

/**
 * My pond: the Blender-rendered lake at the angler's own time of day and under their own weather (`lookAt`). One wide
 * picture, larger than the screen: drag to look along the shores, pinch to zoom in (`usePanZoom`); a phone on its side
 * takes in its whole width. The waterfall runs, ripples cross the water, birds fly over, and the caught fish show
 * under the surface (`SurfaceFish`). Tap the water (or ↓) to dive: under water is one wide picture too, dragged and
 * zoomed the same way, and the caught fish swim its whole width; the rest are faint shadows. Tap a fish for its card,
 * tap the water to feed. The garage on the shore opens My gear.
 */
export function PondScreen() {
  const turn = useFreeRotation();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { data: collection, error, refetch } = useCollection();
  const { data: sky } = useSky();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const [under, setUnder] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [feedX, setFeedX] = useState<number | null>(null);
  const dive = useSharedValue(0);
  useEffect(() => {
    dive.value = withTiming(under ? 1 : 0, { duration: 700, easing: Easing.inOut(Easing.cubic) });
  }, [under, dive]);
  useEffect(() => {
    if (feedX === null) return;
    const id = setTimeout(() => setFeedX(null), 3500);
    return () => clearTimeout(id);
  }, [feedX]);

  const cards = useMemo(() => collection?.cards ?? [], [collection]);
  const owned = cards.filter((c) => c.owned);
  // All caught fish swim; a few shadows hint at what is still out there.
  const swimmers = useMemo(() => [...owned, ...cards.filter((c) => !c.owned).slice(0, 4)], [owned, cards]);
  // The picture at zoom 1: as small as still covers the screen.
  const fit = Math.max(width / SHORE.w, height / SHORE.h);
  const plate = useMemo(() => ({ w: SHORE.w * fit, h: SHORE.h * fit }), [fit]);
  const screen = useMemo(() => ({ w: width, h: height }), [width, height]);
  const view = usePanZoom(screen, plate, REST);
  const underFit = Math.max(width / SHORE.under.w, height / SHORE.under.h);
  const deep = useMemo(() => ({ w: SHORE.under.w * underFit, h: SHORE.under.h * underFit }), [underFit]);
  const underView = usePanZoom(screen, deep, UNDER_REST);
  const map = ([x0, y0, x1, y1]: Box) => ({ x: x0 * plate.w, y: y0 * plate.h, w: (x1 - x0) * plate.w, h: (y1 - y0) * plate.h });
  const at = (box: Box) => {
    const r = map(box);
    return { position: 'absolute' as const, left: r.x, top: r.y, width: r.w, height: r.h };
  };
  const { look, phase, falling } = lookAt(now, sky);
  const picture = SHORE.looks[look];
  const overcast = look.endsWith('overcast');
  const ovalOf = ([cx, cy, rx, ry, length]: FishRoute) => {
    const box = map([cx - rx, cy - ry, cx + rx, cy + ry]);
    return { cx: box.x + box.w / 2, cy: box.y + box.h / 2, rx: box.w / 2, ry: box.h / 2, length: map([0, 0, length, 0]).w };
  };

  const aboveStyle = useAnimatedStyle(() => ({ opacity: 1 - dive.value, transform: [{ scale: 1 + dive.value * 0.6 }] }));
  const underStyle = useAnimatedStyle(() => ({ opacity: dive.value, transform: [{ scale: 1.15 - dive.value * 0.15 }] }));
  // The garage's label stays the size of a label however far the picture is zoomed in.
  const tagStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 / view.zoom.get() }] }));

  // Where on the picture the water was tapped, however far it is dragged or zoomed.
  const tapUnder = (e: GestureResponderEvent) => setFeedX(underView.spot(e.nativeEvent.pageX, e.nativeEvent.pageY).x);
  // Every fish has its own distance, spread evenly from right in front (0) to the back of the water (1) and drawn back
  // to front. The near ones use all the open water, below the surface's glitter and above the weeds on the floor; the
  // far ones keep to a narrower band round eye level, where distant water is in the picture.
  const shoal = useMemo(
    () =>
      swimmers
        .map((card, i) => {
          const far = (i * 0.618) % 1;
          const top = 0.2 + 0.18 * far;
          return { card, seed: i + 1, far, y: deep.h * (top + (0.68 - 0.1 * far - top) * (((i * 37) % 100) / 100)) };
        })
        .sort((a, b) => b.far - a.far),
    [swimmers, deep.h],
  );

  return (
    <View style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, aboveStyle]} pointerEvents={under ? 'none' : 'auto'}>
        <Animated.View style={[styles.plate, { width: plate.w, height: plate.h }, view.style]} {...view.handlers}>
          <Image source={picture.shore} style={StyleSheet.absoluteFill} contentFit="fill" transition={FADE} />
          {/* What moves in the picture: the waterfall's own rendered loop, and ripples the wind pushes over the lake. */}
          <Image source={picture.falls.source} style={at(picture.falls.box)} contentFit="fill" pointerEvents="none" transition={FADE} />
          <Image source={SHORE.ripples.source} style={[at(SHORE.ripples.box), { opacity: RIPPLES[phase] * (overcast ? 0.7 : 1) }]} contentFit="fill" pointerEvents="none" />
          <SurfaceFish cards={owned} routes={SHORE.fish} schools={SHORE.schools} ovalOf={ovalOf} dim={SEEN[phase]} />
          <Pressable style={at(SHORE.water)} onPress={() => setUnder(true)} accessibilityRole="button" accessibilityLabel={t('pond.dive')} />
          <Pressable style={[at(SHORE.garage), styles.garage]} onPress={() => router.push('/me/gear')} accessibilityRole="button" accessibilityLabel={t('garage.title')}>
            <Animated.View style={[styles.tag, tagStyle]}>
              <Sailboat color="#fff" size={14} />
              <AppText variant="small" style={styles.white}>
                {t('garage.title')}
              </AppText>
            </Animated.View>
          </Pressable>
          {falling || BIRDS[phase] === 0 ? null : <Birds width={plate.w} height={plate.h} dim={BIRDS[phase]} />}
        </Animated.View>
        {falling ? <Falling kind={falling} width={width} height={height} /> : null}
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, underStyle]} pointerEvents={under ? 'auto' : 'none'}>
        <Animated.View style={[styles.plate, { width: deep.w, height: deep.h }, underView.style]} {...underView.handlers}>
          <Pressable style={StyleSheet.absoluteFill} onPress={tapUnder} accessibilityLabel={t('pond.feed')}>
            <Image source={SHORE.under.source} style={StyleSheet.absoluteFill} contentFit="fill" />
          </Pressable>
          {under
            ? shoal.map(({ card, seed, far, y }) => (
                <SwimmingFish
                  key={card.species.code}
                  card={card}
                  seed={seed}
                  far={far}
                  unit={deep.h}
                  lane={{ left: -20, right: deep.w + 20, y }}
                  feedX={card.owned ? feedX : null}
                  onPress={() => setOpen(cards.indexOf(card))}
                />
              ))
            : null}
        </Animated.View>
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.deep, { opacity: DIM[phase] + (overcast ? 0.1 : 0) }]} />
      </Animated.View>

      <View style={[styles.bar, { paddingTop: insets.top + 8, paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.round} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <ChevronLeft color="#fff" size={24} />
        </Pressable>
        <View style={styles.title}>
          <AppText variant="h3" style={styles.white}>
            {t('pond.title')}
          </AppText>
          <AppText variant="small" style={styles.dim}>
            {t('pond.count', { count: owned.length })}
          </AppText>
        </View>
        <TurnButton turn={turn} style={styles.round} />
        <Pressable
          onPress={() => setUnder((u) => !u)}
          style={styles.round}
          accessibilityRole="button"
          accessibilityLabel={t(under ? 'pond.surface' : 'pond.dive')}
        >
          {under ? <ArrowUp color="#fff" size={22} /> : <ArrowDown color="#fff" size={22} />}
        </Pressable>
      </View>
      <View style={[styles.hint, { bottom: insets.bottom + 24 }]} pointerEvents="none">
        <AppText variant="small" style={styles.white}>
          {error && !collection ? '' : t(under ? (owned.length ? 'pond.hintUnder' : 'pond.emptyUnder') : 'pond.hintShore')}
        </AppText>
      </View>
      {error && !collection ? (
        <View style={styles.error}>
          <ErrorView message={error.message} onRetry={() => void refetch()} />
        </View>
      ) : null}
      <CardModal cards={cards} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1314' },
  plate: { position: 'absolute', left: 0, top: 0, transformOrigin: 'left top' },
  deep: { backgroundColor: '#04101c' },
  garage: { alignItems: 'center' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: -14, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  bar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, alignItems: 'center' },
  white: { color: '#fff' },
  dim: { color: 'rgba(255,255,255,0.75)' },
  hint: { position: 'absolute', alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  error: { position: 'absolute', left: 16, right: 16, top: '40%', backgroundColor: 'rgba(11,19,20,0.9)', borderRadius: 16 },
});
