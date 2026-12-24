import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { Skin } from '@/theme';

/** Echo's mark as in the web app (.ec-avatar), drawn as a float: two rings ping outwards in turn. */
export function EchoAvatar({ size = 24 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size }} aria-hidden>
      <Ring size={size} delay={0} />
      <Ring size={size} delay={1400} />
      <Svg width={size} height={size} viewBox="0 0 30 30" style={StyleSheet.absoluteFill}>
        <G transform="rotate(18 15 15)" stroke={Skin.ink} strokeWidth={1.8} strokeLinecap="round">
          <Path d="M15 2.5v5M15 23v4.5" />
          <Path d="M9 15a6 7.5 0 0 1 12 0z" fill={Skin.press} />
          <Path d="M9 15h12c0 5.5-3 8.2-6 8.2s-6-2.7-6-8.2z" fill={Skin.card} />
          <Path d="M11 18.5h8" stroke={Skin.blue} />
        </G>
      </Svg>
    </View>
  );
}

/** One ring: from the core's edge out to full size while fading, every 2.8 s (@keyframes ec-ping). */
function Ring({ size, delay }: { size: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.set(withDelay(delay, withRepeat(withTiming(1, { duration: 2800, easing: Easing.out(Easing.ease) }), -1)));
  }, [t, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.get(), [0, 0.15, 1], [0, 0.9, 0]),
    transform: [{ scale: interpolate(t.get(), [0, 1], [0.4, 1]) }],
  }));
  return <Animated.View style={[styles.ring, { width: size, height: size, borderRadius: size / 2, borderWidth: size <= 24 ? 1.5 : 2 }, style]} />;
}

const styles = StyleSheet.create({
  ring: { position: 'absolute', borderColor: Skin.blue },
});
