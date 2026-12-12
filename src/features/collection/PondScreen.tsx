import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ArrowDown, ArrowUp, ChevronLeft } from 'lucide-react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { ErrorView } from '@/components/ui/state-views';
import { useCollectionStore } from './collectionStore';
import { CardModal } from './components/CardModal';
import { SwimmingFish } from './components/SwimmingFish';

const ABOVE = require('../../../assets/pond/above.webp');
const UNDER = require('../../../assets/pond/under.webp');
/** The Blender plates are 900 x 1948; the pond water on the shore plate, as fractions of the plate. */
const PLATE = { w: 900, h: 1948 };
const POND = { x0: 0.2, x1: 0.68, y0: 0.4, y1: 0.5 };

/** Where a plate point lands on screen with contentFit "cover". */
function coverMap(sw: number, sh: number) {
  const scale = Math.max(sw / PLATE.w, sh / PLATE.h);
  const ox = (sw - PLATE.w * scale) / 2;
  const oy = (sh - PLATE.h * scale) / 2;
  return (fx: number, fy: number) => ({ x: ox + fx * PLATE.w * scale, y: oy + fy * PLATE.h * scale });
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
 * My pond: the Blender-rendered shore. Tap the water (or ↓) to dive: caught fish swim under water,
 * the rest are faint shadows. Tap a fish for its card, tap the water to feed.
 */
export function PondScreen() {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { collection, error, load } = useCollectionStore();
  const [under, setUnder] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [feedX, setFeedX] = useState<number | null>(null);
  const dive = useSharedValue(0);
  useEffect(() => {
    if (!collection) void load();
  }, [collection, load]);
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
  const map = coverMap(width, height);
  const a = map(POND.x0, POND.y0);
  const b = map(POND.x1, POND.y1);
  const pond = { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };

  const aboveStyle = useAnimatedStyle(() => ({ opacity: 1 - dive.value, transform: [{ scale: 1 + dive.value * 0.6 }] }));
  const underStyle = useAnimatedStyle(() => ({ opacity: dive.value, transform: [{ scale: 1.15 - dive.value * 0.15 }] }));

  const tapUnder = (e: GestureResponderEvent) => setFeedX(e.nativeEvent.locationX);
  const top = height * 0.28;
  const bottom = height * 0.78;

  return (
    <View style={styles.root}>
      <Animated.View style={[StyleSheet.absoluteFill, aboveStyle]} pointerEvents={under ? 'none' : 'auto'}>
        <Image source={ABOVE} style={StyleSheet.absoluteFill} contentFit="cover" />
        {owned.slice(0, 6).map((c, i) => (
          <Shadow key={c.species.code} i={i} area={pond} />
        ))}
        <Pressable
          style={[styles.pondHit, { left: pond.x, top: pond.y, width: pond.w, height: pond.h }]}
          onPress={() => setUnder(true)}
          accessibilityRole="button"
          accessibilityLabel={t('pond.dive')}
        />
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, underStyle]} pointerEvents={under ? 'auto' : 'none'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={tapUnder} accessibilityLabel={t('pond.feed')}>
          <Image source={UNDER} style={StyleSheet.absoluteFill} contentFit="cover" />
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

      <View style={[styles.bar, { paddingTop: insets.top + 8 }]}>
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
          <ErrorView message={error} onRetry={load} />
        </View>
      ) : null}
      <CardModal cards={cards} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1314' },
  pondHit: { position: 'absolute' },
  shadow: { position: 'absolute', left: 0, top: 0, width: 34, height: 11, borderRadius: 8, backgroundColor: 'rgba(8,30,28,0.45)' },
  bar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 10 },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, alignItems: 'center' },
  white: { color: '#fff' },
  dim: { color: 'rgba(255,255,255,0.75)' },
  hint: { position: 'absolute', alignSelf: 'center', backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
  error: { position: 'absolute', left: 16, right: 16, top: '40%', backgroundColor: 'rgba(11,19,20,0.9)', borderRadius: 16 },
});
