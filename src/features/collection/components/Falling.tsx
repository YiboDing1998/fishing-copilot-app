import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { WEATHER } from '../data/scenes';

type LayerProps = { source: number; size: number; ms: number; sway: number; opacity: number; width: number; height: number };

/** Tiled copies of one seamless square, sliding down by one square per loop (and swaying, for snow). */
function Layer({ source, size, ms, sway, opacity, width, height }: LayerProps) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1, false);
  }, [t, ms]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: (t.value - 1) * size }, { translateX: sway * Math.sin(t.value * 2 * Math.PI) }],
  }));
  const cols = Math.ceil((width + 2 * sway) / size);
  const rows = Math.ceil(height / size) + 1;
  return (
    <Animated.View style={[styles.layer, { left: -sway, width: cols * size, height: rows * size, opacity }, style]}>
      {Array.from({ length: cols * rows }, (_, i) => (
        <Image key={i} source={source} style={{ width: size, height: size }} />
      ))}
    </Animated.View>
  );
}

// Far layer first: small and slow behind, large and fast in front. `ms` is the time to fall one square.
const LAYERS = {
  rain: [
    { scale: 0.45, ms: 480, sway: 0, opacity: 0.4 },
    { scale: 0.8, ms: 560, sway: 0, opacity: 0.55 },
  ],
  snow: [
    { scale: 0.4, ms: 8500, sway: 8, opacity: 0.7 },
    { scale: 0.7, ms: 6800, sway: 14, opacity: 0.85 },
    { scale: 1.05, ms: 5200, sway: 20, opacity: 0.9 },
  ],
} as const;

/**
 * Rain or snow over the whole screen. The rain's sheet is turned a little so it falls on a slant; it is larger than
 * the screen so its corners never show.
 */
export function Falling({ kind, width, height }: { kind: 'rain' | 'snow'; width: number; height: number }) {
  const slant = kind === 'rain';
  const w = slant ? width * 1.4 : width;
  const h = slant ? height * 1.4 : height;
  return (
    <View
      pointerEvents="none"
      style={[styles.sheet, { left: (width - w) / 2, top: (height - h) / 2, width: w, height: h }, slant ? styles.slant : null]}
    >
      {LAYERS[kind].map((l) => (
        <Layer key={l.scale} source={WEATHER[kind]} size={WEATHER.tile * l.scale} ms={l.ms} sway={l.sway} opacity={l.opacity} width={w} height={h} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', overflow: 'hidden' },
  slant: { transform: [{ rotate: '8deg' }] },
  layer: { position: 'absolute', top: 0, flexDirection: 'row', flexWrap: 'wrap' },
});
