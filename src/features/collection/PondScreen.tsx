import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowDown, ArrowUp, ChevronLeft, Sailboat } from 'lucide-react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { ErrorView } from '@/components/ui/state-views';
import { ToolButton } from '@/components/ui/tool-button';
import { Block, Fonts, Radius, useTheme } from '@/theme';
import { useCollection, useSky } from './queries';
import { Birds } from './components/Birds';
import { CardModal } from './components/CardModal';
import { Falling } from './components/Falling';
import { SurfaceFish } from './components/SurfaceFish';
import { Pinned } from './components/Pinned';
import { SwimmingFish } from './components/SwimmingFish';
import { TurnButton } from './components/TurnButton';
import { SHORE, type Box, type FishRoute } from './data/scenes';
import { lookAt, type Phase } from './sky';
import { useFreeRotation } from './use-free-rotation';
import { usePanZoom, useZoomedOut } from './use-pan-zoom';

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
// What the screen is under the pictures, and what a small picture's lowest edge fades into.
const ROOT = '#0b1314';
const ROOT_CLEAR = 'rgba(11,19,20,0)';

/**
 * My pond: the Blender-rendered lake at the angler's own time of day and under their own weather (`lookAt`). One wide
 * picture, larger than the screen: drag to look along the shores, pinch to zoom in (`usePanZoom`); a phone on its side
 * takes in its whole width, an upright one can be pinched out until it does: then the lake lies across the screen
 * with its sky above it and the water under it below (Jimmy 2026-12-23). The waterfall runs, ripples cross the water, birds fly over, and the caught fish show
 * under the surface (`SurfaceFish`). Tap the water (or ↓) to dive: under water is one wide picture too, dragged and
 * zoomed the same way, and the caught fish swim its whole width; the rest are faint shadows. Tap a fish for its card,
 * tap the water to feed. The garage on the shore opens My gear.
 */
export function PondScreen() {
  const turn = useFreeRotation();
  const { t } = useTranslation();
  const { colors } = useTheme();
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
  const underFit = Math.max(width / SHORE.under.w, height / SHORE.under.h);
  const deep = useMemo(() => ({ w: SHORE.under.w * underFit, h: SHORE.under.h * underFit }), [underFit]);
  // Held upright the phone shows a part of each picture's width. Both can be pinched smaller, until the whole width is
  // on the screen: a band across it. At their smallest the two bands lie one over the other, the lake and under it its
  // water, as low on the screen as leaves the hint its room, with the sky going on above them. The band that is not being
  // moved is a still picture (`whole`), and a tap on it changes over to it.
  const min = Math.min(1, width / plate.w);
  const underMin = Math.min(1, width / deep.w);
  const band = { top: Math.max(insets.top + 76, height - insets.bottom - 84 - plate.h * min - deep.h * underMin), shore: plate.h * min, deep: deep.h * underMin };
  const view = usePanZoom(screen, plate, REST, min, band.top);
  const underView = usePanZoom(screen, deep, UNDER_REST, underMin, band.top + band.shore);
  const whole = { shore: useZoomedOut(underView.zoom, underMin < 1 ? 1 : 0), deep: useZoomedOut(view.zoom, min < 1 ? 1 : 0) };
  // Pinched smaller than the screen, a picture has no hard edge: its top and bottom fade into what lies round it.
  const edgeStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (1 - view.zoom.get()) * 4)) }));
  const underEdgeStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, (1 - underView.zoom.get()) * 4)) }));
  const map = ([x0, y0, x1, y1]: Box) => ({ x: x0 * plate.w, y: y0 * plate.h, w: (x1 - x0) * plate.w, h: (y1 - y0) * plate.h });
  const at = (box: Box) => {
    const r = map(box);
    return { position: 'absolute' as const, left: r.x, top: r.y, width: r.w, height: r.h };
  };
  const { look, phase, falling } = lookAt(now, sky);
  const picture = SHORE.looks[look];
  const overcast = look.endsWith('overcast');
  const dim = DIM[phase] + (overcast ? 0.1 : 0);
  const clear = picture.ground + '00';
  const ovalOf = ([cx, cy, rx, ry, length]: FishRoute) => {
    const box = map([cx - rx, cy - ry, cx + rx, cy + ry]);
    return { cx: box.x + box.w / 2, cy: box.y + box.h / 2, rx: box.w / 2, ry: box.h / 2, length: map([0, 0, length, 0]).w };
  };

  const aboveStyle = useAnimatedStyle(() => ({ opacity: 1 - dive.value, transform: [{ scale: 1 + dive.value * 0.6 }] }));
  const underStyle = useAnimatedStyle(() => ({ opacity: dive.value, transform: [{ scale: 1.15 - dive.value * 0.15 }] }));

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
      {/* Round the pictures when they are small: the sky above, going deeper upward, and the dark of the near trees below. */}
      <LinearGradient
        colors={[picture.sky[0], picture.sky[1], picture.ground, ROOT]}
        locations={[0, (band.top + band.shore * 0.1) / height, (band.top + band.shore * 0.9) / height, Math.min(1, (band.top + band.shore + band.deep + 60) / height)]}
        style={StyleSheet.absoluteFill}
      />
      {/* Drag and pinch are taken anywhere on the screen, so a small picture can be pinched open from the room round it. */}
      <Animated.View style={[StyleSheet.absoluteFill, aboveStyle]} pointerEvents={under ? 'none' : 'auto'} {...view.handlers}>
        {whole.deep ? (
          <Pressable
            style={[styles.still, { top: band.top + band.shore, height: band.deep }]}
            onPress={() => setUnder(true)}
            accessibilityRole="button"
            accessibilityLabel={t('pond.dive')}
          >
            <Image source={SHORE.under.source} style={StyleSheet.absoluteFill} contentFit="fill" />
            <View style={[StyleSheet.absoluteFill, styles.deep, { opacity: dim }]} />
            <LinearGradient colors={[picture.ground, clear]} style={[styles.edge, { top: 0, height: band.deep * 0.12 }]} />
            <LinearGradient colors={[ROOT_CLEAR, ROOT]} style={[styles.edge, { bottom: 0, height: band.deep * 0.2 }]} />
          </Pressable>
        ) : null}
        <Animated.View style={[styles.plate, { width: plate.w, height: plate.h }, view.style]}>
          <Image source={picture.shore} style={StyleSheet.absoluteFill} contentFit="fill" transition={FADE} />
          {/* What moves in the picture: the waterfall's own rendered loop, and ripples the wind pushes over the lake. */}
          <Image source={picture.falls.source} style={at(picture.falls.box)} contentFit="fill" pointerEvents="none" transition={FADE} />
          <Image source={SHORE.ripples.source} style={[at(SHORE.ripples.box), { opacity: RIPPLES[phase] * (overcast ? 0.7 : 1) }]} contentFit="fill" pointerEvents="none" />
          <SurfaceFish cards={owned} routes={SHORE.fish} schools={SHORE.schools} ovalOf={ovalOf} dim={SEEN[phase]} />
          <Pressable style={at(SHORE.water)} onPress={() => setUnder(true)} accessibilityRole="button" accessibilityLabel={t('pond.dive')} />
          <Pressable style={at(SHORE.garage)} onPress={() => router.push('/me/gear')} accessibilityRole="button" accessibilityLabel={t('garage.title')} />
          {falling || BIRDS[phase] === 0 ? null : <Birds width={plate.w} height={plate.h} dim={BIRDS[phase]} />}
          <Animated.View style={[StyleSheet.absoluteFill, edgeStyle]} pointerEvents="none">
            <LinearGradient colors={[picture.sky[1], picture.sky[1] + '00']} style={[styles.edge, { top: -1, height: plate.h * 0.1 }]} />
            <LinearGradient colors={[clear, picture.ground]} style={[styles.edge, { bottom: -1, height: plate.h * 0.14 }]} />
          </Animated.View>
        </Animated.View>
        {/* The garage's label, over the picture so it stays sharp at any zoom: on the roof's edge. */}
        <Pinned view={view} at={{ x: ((SHORE.garage[0] + SHORE.garage[2]) / 2) * plate.w, y: SHORE.garage[1] * plate.h }}>
          <View style={styles.tag}>
            <Sailboat color={Block.ink} size={15} />
            <AppText variant="small" style={styles.inkBold}>
              {t('garage.title')}
            </AppText>
          </View>
        </Pinned>
        {falling ? <Falling kind={falling} width={width} height={height} /> : null}
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, underStyle]} pointerEvents={under ? 'auto' : 'none'} {...underView.handlers}>
        {whole.shore ? (
          <Pressable
            style={[styles.still, { top: band.top, height: band.shore }]}
            onPress={() => setUnder(false)}
            accessibilityRole="button"
            accessibilityLabel={t('pond.surface')}
          >
            <Image source={picture.shore} style={StyleSheet.absoluteFill} contentFit="fill" />
            <LinearGradient colors={[picture.sky[1], picture.sky[1] + '00']} style={[styles.edge, { top: 0, height: band.shore * 0.1 }]} />
            <LinearGradient colors={[clear, picture.ground]} style={[styles.edge, { bottom: 0, height: band.shore * 0.14 }]} />
          </Pressable>
        ) : null}
        <Animated.View style={[styles.plate, { width: deep.w, height: deep.h }, underView.style]}>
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
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.deep, { opacity: dim }]} />
          <Animated.View style={[StyleSheet.absoluteFill, underEdgeStyle]} pointerEvents="none">
            <LinearGradient colors={[picture.ground, clear]} style={[styles.edge, { top: -1, height: deep.h * 0.12 }]} />
            <LinearGradient colors={[ROOT_CLEAR, ROOT]} style={[styles.edge, { bottom: -1, height: deep.h * 0.2 }]} />
          </Animated.View>
        </Animated.View>
      </Animated.View>

      <View style={[styles.bar, { paddingTop: insets.top + 8, paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]}>
        <ToolButton label={t('common.back')} onPress={() => router.back()}>
          <ChevronLeft color={colors.text} size={24} />
        </ToolButton>
        <View style={styles.title}>
          <View style={styles.plaque}>
            <AppText variant="h3" style={styles.white}>
              {t('pond.title')}
            </AppText>
            <AppText variant="small" style={styles.dim}>
              {t('pond.count', { count: owned.length })}
            </AppText>
          </View>
        </View>
        <TurnButton turn={turn} />
        <ToolButton label={t(under ? 'pond.surface' : 'pond.dive')} onPress={() => setUnder((u) => !u)}>
          {under ? <ArrowUp color={colors.text} size={22} strokeWidth={3} /> : <ArrowDown color={colors.text} size={22} strokeWidth={3} />}
        </ToolButton>
      </View>
      <View style={[styles.hint, { bottom: insets.bottom + 24 }]} pointerEvents="none">
        <AppText variant="small" style={styles.whiteBold}>
          {error && !collection ? '' : t(under ? (owned.length ? 'pond.hintUnder' : 'pond.emptyUnder') : 'pond.hintShore')}
        </AppText>
      </View>
      {error && !collection ? (
        <View style={[styles.error, { backgroundColor: colors.surface }]}>
          <ErrorView message={error.message} onRetry={() => void refetch()} />
        </View>
      ) : null}
      <CardModal cards={cards} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ROOT },
  plate: { position: 'absolute', left: 0, top: 0, transformOrigin: 'left top' },
  deep: { backgroundColor: '#04101c' },
  still: { position: 'absolute', left: 0, right: 0 },
  edge: { position: 'absolute', left: 0, right: 0 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: Block.lime, borderWidth: 2.5, borderColor: Block.ink, borderRadius: Radius.md, paddingHorizontal: 10, paddingVertical: 5 },
  bar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, alignItems: 'center' },
  // The title lies on the picture (bright sky, pale water): an ink block keeps it readable, as in the garage.
  plaque: { alignItems: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: Radius.md, backgroundColor: Block.ink },
  white: { color: '#FFFFFF' },
  whiteBold: { color: '#FFFFFF', fontFamily: Fonts.bold },
  inkBold: { color: Block.ink, fontFamily: Fonts.bold },
  dim: { color: '#FFFFFF', opacity: 0.78 },
  hint: { position: 'absolute', alignSelf: 'center', maxWidth: '90%', backgroundColor: Block.ink, borderRadius: Radius.md, paddingHorizontal: 14, paddingVertical: 8 },
  error: { position: 'absolute', left: 16, right: 16, top: '40%', borderRadius: Radius.xl },
});
