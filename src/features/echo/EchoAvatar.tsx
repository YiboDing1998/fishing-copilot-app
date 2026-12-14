import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

/** Echo's mark as in the web app (.ec-avatar): a lime-to-teal core and two rings that ping outwards in turn. */
export function EchoAvatar({ size = 24 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden>
      <Ring size={size} delay={0} />
      <Ring size={size} delay={1400} />
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="ec-core" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#C9F39A" />
            <Stop offset="1" stopColor="#3FAE8C" />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size * 0.2} fill="url(#ec-core)" />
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
  ring: { position: 'absolute', borderColor: '#6FD3B0' },
});
