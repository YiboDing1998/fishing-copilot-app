import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ArrowDown, ArrowUp, ChevronLeft, Sailboat } from 'lucide-react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { ErrorView } from '@/components/ui/state-views';
import { useCollection } from './queries';
import { CardModal } from './components/CardModal';
import { SwimmingFish } from './components/SwimmingFish';
import { SHORE, type Box } from './data/scenes';
import { useFreeRotation } from './use-free-rotation';

/** Where a point of a plate (as fractions) lands on screen with contentFit "cover". */
function coverMap(sw: number, sh: number, plate: { w: number; h: number }) {
  const scale = Math.max(sw / plate.w, sh / plate.h);
  const ox = (sw - plate.w * scale) / 2;
  const oy = (sh - plate.h * scale) / 2;
  return ([x0, y0, x1, y1]: Box) => ({ x: ox + x0 * plate.w * scale, y: oy + y0 * plate.h * scale, w: (x1 - x0) * plate.w * scale, h: (y1 - y0) * plate.h * scale });
}

function Shadow({ i, area }: { i: number; area: { x: number; y: number; w: number; h: number } }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 7000 + i * 1300, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [i, t]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: area.x + area.w * (0.15 + 0.7 * ((t.value + i * 0.27) % 1)) },
      { translateY: area.y + area.h * (0.3 + 0.4 * Math.sin((t.value + i) * Math.PI)) },
      { rotate: `${(i % 2 ? 1 : -1) * 12}deg` },
    ],
  }));
  return <Animated.View pointerEvents="none" style={[styles.shadow, style]} />;
}

/**
 * My pond: the Blender-rendered lake, upright or with the phone on its side. Tap the water (or ↓) to dive: caught
 * fish swim under water, the rest are faint shadows. Tap a fish for its card, tap the water to feed. The garage on
 * the shore opens My gear.
 */
export function PondScreen() {
  useFreeRotation();
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { data: collection, error, refetch } = useCollection();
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
  const scene = width > height ? SHORE.landscape : SHORE.portrait;
  const map = coverMap(width, height, scene);
  const pond = map(scene.water);
  const garage = map(scene.garage);

  const aboveStyle = useAnimatedStyle(() => ({ opacity: 1 - dive.value, transform: [{ scale: 1 + dive.value * 0.6 }] }));
  const underStyle = useAnimatedStyle(() => ({ opacity: dive.value, transform: [{ scale: 1.15 - dive.value * 0.15 }] }));

  const tapUnder = (e: GestureResponderEvent) => setFeedX(e.nativeEvent.locationX);
  const top = height * 0.28;
  const bottom = height * 0.78;

  return (
    <View style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, aboveStyle]} pointerEvents={under ? 'none' : 'auto'}>
        <Image source={scene.shore} style={StyleSheet.absoluteFill} contentFit="cover" />
        {owned.slice(0, 6).map((c, i) => (
          <Shadow key={c.species.code} i={i} area={pond} />
        ))}
        <Pressable
          style={[styles.pondHit, { left: pond.x, top: pond.y, width: pond.w, height: pond.h }]}
          onPress={() => setUnder(true)}
          accessibilityRole="button"
          accessibilityLabel={t('pond.dive')}
        />
        <Pressable
          style={[styles.pondHit, styles.garage, { left: garage.x, top: garage.y, width: garage.w, height: garage.h }]}
          onPress={() => router.push('/me/gear')}
          accessibilityRole="button"
          accessibilityLabel={t('garage.title')}
        >
          <View style={styles.tag}>
            <Sailboat color="#fff" size={14} />
            <AppText variant="small" style={styles.white}>
              {t('garage.title')}
            </AppText>
          </View>
        </Pressable>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, underStyle]} pointerEvents={under ? 'auto' : 'none'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={tapUnder} accessibilityLabel={t('pond.feed')}>
          <Image source={scene.under} style={StyleSheet.absoluteFill} contentFit="cover" />
        </Pressable>
        {under
          ? swimmers.map((c, i) => (
              <SwimmingFish
                key={c.species.code}
                card={c}
                seed={i + 1}
                lane={{ left: -20, right: width + 20, y: top + ((bottom - top) * ((i * 37) % 100)) / 100 }}
                feedX={c.owned ? feedX : null}
                onPress={() => setOpen(cards.indexOf(c))}
              />
            ))
          : null}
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
  pondHit: { position: 'absolute' },
  garage: { alignItems: 'center' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: -14, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  shadow: { position: 'absolute', left: 0, top: 0, width: 34, height: 11, borderRadius: 8, backgroundColor: 'rgba(8,30,28,0.45)' },
  bar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, alignItems: 'center' },
  white: { color: '#fff' },
  dim: { color: 'rgba(255,255,255,0.75)' },
  hint: { position: 'absolute', alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  error: { position: 'absolute', left: 16, right: 16, top: '40%', backgroundColor: 'rgba(11,19,20,0.9)', borderRadius: 16 },
});
