import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';

/**
 * A flight across the picture: when in the loop it starts (s), how long it takes (s), from where to where and how wide a
 * bird's wings are at each end (fractions of the picture's width, y of its height), and how many fly together.
 */
type Flight = { at: number; takes: number; from: [number, number]; to: [number, number]; span: [number, number]; birds: number };

// One loop of everything that flies; flights are spaced so the sky is empty most of the time.
const LOOP = 96;
const FLIGHTS: Flight[] = [
  { at: 4, takes: 30, from: [-0.04, 0.215], to: [1.04, 0.135], span: [0.007, 0.007], birds: 7 }, // a skein far off, along the mountains
  { at: 38, takes: 24, from: [1.04, 0.47], to: [-0.04, 0.36], span: [0.017, 0.012], birds: 5 }, // low over the lake
  { at: 70, takes: 20, from: [0.08, 0.74], to: [0.6, 0.3], span: [0.026, 0.009], birds: 1 }, // one big bird, out over the water and away
];
const INK = '#20262a';

type BirdProps = { clock: SharedValue<number>; flight: Flight; k: number; width: number; height: number; dim: number };

/** One bird: two wings that beat, with a short glide now and then. The k-th of a flight keeps its place in the V. */
function Bird({ clock, flight, k, width, height, dim }: BirdProps) {
  const side = k % 2 ? 1 : -1;
  const back = Math.ceil(k / 2);
  const dx = flight.to[0] - flight.from[0];
  const dy = flight.to[1] - flight.from[1];
  const turn = Math.atan2(dy * height, dx * width);

  const where = (t: number) => {
    'worklet';
    const p = (t - flight.at) / flight.takes;
    const span = (flight.span[0] + (flight.span[1] - flight.span[0]) * p) * width;
    // behind the leader along the way it flies, and out to one side
    const lag = back * 1.5 * span;
    const out = side * back * 1.1 * span;
    return {
      p,
      span,
      x: (flight.from[0] + dx * p) * width - Math.cos(turn) * lag - Math.sin(turn) * out,
      y: (flight.from[1] + dy * p) * height - Math.sin(turn) * lag + Math.cos(turn) * out * 0.5 + Math.sin(t * 0.9 + k) * span * 0.25,
    };
  };
  const body = useAnimatedStyle(() => {
    const b = where(clock.get());
    const seen = b.p > 0 && b.p < 1;
    return { opacity: seen ? dim : 0, transform: [{ translateX: b.x }, { translateY: b.y }, { scale: b.span / 100 }] };
  });
  const flap = (t: number) => {
    'worklet';
    const glide = Math.sin(t * 0.55 + k * 0.6) > 0.72 ? 0.25 : 1; // wings held nearly still for a moment
    return -8 + 30 * Math.sin(t * 7.5 + k * 1.7) * glide;
  };
  const left = useAnimatedStyle(() => ({ transform: [{ rotate: `${flap(clock.get())}deg` }] }));
  const right = useAnimatedStyle(() => ({ transform: [{ rotate: `${-flap(clock.get())}deg` }] }));

  // Drawn 100 wide and scaled to its wingspan.
  return (
    <Animated.View style={[styles.bird, body]}>
      <Animated.View style={[styles.wing, styles.left, left]} />
      <Animated.View style={[styles.wing, styles.right, right]} />
      <View style={styles.body} />
    </Animated.View>
  );
}

/**
 * Birds that cross the lake picture now and then: a far skein along the mountains, a few low over the water, one big
 * bird flying out and away. `width` and `height` are the picture's size; they move with it. `dim` is how well the
 * light shows them (0 hides them).
 */
export function Birds({ width, height, dim }: { width: number; height: number; dim: number }) {
  const clock = useSharedValue(0);
  useEffect(() => {
    clock.set(withRepeat(withTiming(LOOP, { duration: LOOP * 1000, easing: Easing.linear }), -1, false));
  }, [clock]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {FLIGHTS.flatMap((flight, f) =>
        Array.from({ length: flight.birds }, (_, k) => <Bird key={`${f}-${k}`} clock={clock} flight={flight} k={k} width={width} height={height} dim={dim} />),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bird: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  wing: { position: 'absolute', top: -5, width: 50, height: 10, backgroundColor: INK },
  left: { left: -50, borderTopLeftRadius: 10, borderBottomLeftRadius: 3, transformOrigin: 'right center' },
  right: { left: 0, borderTopRightRadius: 10, borderBottomRightRadius: 3, transformOrigin: 'left center' },
  body: { position: 'absolute', left: -9, top: -8, width: 18, height: 20, borderRadius: 9, backgroundColor: INK },
});
