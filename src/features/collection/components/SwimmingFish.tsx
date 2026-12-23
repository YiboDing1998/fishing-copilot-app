import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import type { Card } from '@/services/api/collection';
import { FISH_PHOTOS } from '../data/species-art';
import { FishSilhouette } from './FishSilhouette';

type Props = {
  card: Card;
  /** Swim lane: left and right edge (px) and depth (px from the top). */
  lane: { left: number; right: number; y: number };
  /** How far away it swims: 0 right in front, 1 at the back of the water. */
  far: number;
  /** The picture's height (px): the fish go by it, so they fit the scene on any screen. */
  unit: number;
  seed: number;
  /** A feeding point (px); fish swim to it, then go back to cruising. */
  feedX: number | null;
  onPress: () => void;
};

/**
 * A caught fish cruising its lane under water: size grows with the card level, SSR / UR fish glow,
 * it turns at each end and bobs a little. Fish not caught yet are faint dark shadows that cannot be tapped.
 * A fish further away is smaller, slower and paler in the haze (down to two fifths the size at the back): fish of one
 * size all over the picture made the water look like a tank (Jimmy 2026-12-22).
 */
export function SwimmingFish({ card, lane, far, unit, seed, feedX, onPress }: Props) {
  const photo = FISH_PHOTOS[card.species.code];
  const owned = card.owned;
  const near = 1 - 0.6 * far;
  const width = unit * (owned ? 0.06 + (card.level ?? 1) * 0.0045 : 0.06) * near;
  const height = photo ? width / photo.aspect : width * 0.42;
  const span = Math.max(1, lane.right - lane.left - width);
  const x = useSharedValue(lane.left + ((seed * 97) % span));
  const dir = useSharedValue(1);
  const bob = useSharedValue(0);
  // Each fish has its own pace (22 to 37 points a second right in front, less further away), so a lane as wide as the
  // whole picture takes as long as it is wide.
  const duration = (span / ((22 + ((seed * 13) % 16)) * near)) * 1000;

  useEffect(() => {
    const start = lane.left + ((seed * 97) % span);
    const toRight = lane.left + span;
    const cruise = () =>
      withRepeat(
        withSequence(
          withTiming(toRight, { duration: duration * ((toRight - start) / span || 1), easing: Easing.inOut(Easing.sin) }),
          withTiming(lane.left, { duration, easing: Easing.inOut(Easing.sin) }),
          withTiming(start, { duration: duration * ((start - lane.left) / span || 0.01), easing: Easing.inOut(Easing.sin) }),
        ),
        -1,
      );
    if (feedX === null) {
      x.value = withDelay(seed * 120, cruise());
    } else {
      cancelAnimation(x);
      const target = Math.min(lane.left + span, Math.max(lane.left, feedX - width / 2 + (((seed * 7) % 11) - 5) * 24 * near));
      // A dash at about 200 points a second: the fish nearby get there, the ones far along the picture are still on their way when the food is gone.
      x.value = withTiming(target, { duration: Math.max(1400, Math.abs(target - x.value) * 5) + (seed % 4) * 250, easing: Easing.out(Easing.quad) });
    }
    bob.value = withRepeat(withTiming(1, { duration: 1800 + (seed % 5) * 300, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => {
      cancelAnimation(x);
      cancelAnimation(bob);
    };
  }, [feedX, lane.left, span, seed, duration, width, near, x, bob]);

  const prev = useSharedValue(x.value);
  const style = useAnimatedStyle(() => {
    if (Math.abs(x.value - prev.value) > 0.15) dir.value = x.value > prev.value ? 1 : -1;
    prev.value = x.value;
    return {
      transform: [{ translateX: x.value }, { translateY: lane.y + bob.value * 6 * near }, { scaleX: dir.value }],
    };
  });

  const glow = owned && (card.species.rarity === 'SSR' || card.species.rarity === 'UR');
  return (
    <Animated.View style={[styles.fish, { width, height, opacity: 1 - 0.45 * far }, style]} pointerEvents={owned ? 'auto' : 'none'}>
      <Pressable
        onPress={onPress}
        disabled={!owned}
        // A small fish at the back still takes a finger.
        hitSlop={Math.max(0, (44 - height) / 2)}
        accessibilityRole="button"
        accessibilityLabel={card.species.name}
        style={styles.fill}
      >
        {photo ? (
          <Image
            source={photo.source}
            style={[styles.fill, glow && styles.glow, !owned && { opacity: 0.22 }]}
            contentFit="contain"
            tintColor={owned ? undefined : '#04161a'}
          />
        ) : (
          <FishSilhouette width={width} color={owned ? 'rgba(220,240,235,0.55)' : 'rgba(2,18,22,0.35)'} />
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fish: { position: 'absolute', left: 0, top: 0 },
  fill: { width: '100%', height: '100%' },
  glow: { shadowColor: '#FFD966', shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
});
