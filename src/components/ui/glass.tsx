import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable } from 'expo-glass-effect';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, withAlpha } from '@/theme';
import { darkColors, lightColors } from '@/theme/colors';

type Props = {
  /** Corner radius of the glass shape. */
  radius: number;
  /** For buttons: iOS 26 glass swells and lights up under the finger. */
  interactive?: boolean;
  /** Glass of this mode whatever the app's: dark for a page that lies on a dark picture in both (Me). */
  scheme?: 'light' | 'dark';
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
};

/**
 * A clear glass surface floating over scrolling content. Render it after that content, or the blur does not update.
 * iOS 26 draws the system's Liquid Glass (it bends and lights what passes under it). Older iOS and the web get a blur
 * with a light tint, a sheen from the top and a bright edge. Android shows the tint without the blur: expo-blur needs
 * the content wrapped in a BlurTargetView there; add that when the Android app is being prepared.
 */
export function Glass({ radius, interactive, scheme, style, children }: Props) {
  const { resolvedMode } = useTheme();
  const mode = scheme ?? resolvedMode;
  const dark = mode === 'dark';
  if (isGlassEffectAPIAvailable())
    return (
      <GlassView glassEffectStyle="regular" colorScheme={mode} isInteractive={interactive} style={[{ borderRadius: radius }, style]}>
        {children}
      </GlassView>
    );
  return (
    <View style={[styles.clip, { borderRadius: radius, borderColor: dark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(10, 30, 20, 0.1)' }, style]}>
      <BlurView intensity={dark ? 28 : 36} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha((dark ? darkColors : lightColors).surfaceRaised, 0.35) }]} />
      <LinearGradient
        colors={dark ? ['rgba(255, 255, 255, 0.16)', 'rgba(255, 255, 255, 0.03)'] : ['rgba(255, 255, 255, 0.8)', 'rgba(255, 255, 255, 0.2)']}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
});
