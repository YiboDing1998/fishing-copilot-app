import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme, withAlpha } from '@/theme';

/** Echo's mark: two rings around a lime core (the web app's ec-avatar). */
export function EchoAvatar({ size = 32 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.box, { width: size, height: size }]} accessibilityElementsHidden>
      <View style={[styles.ring, { width: size, height: size, borderRadius: size / 2, borderColor: withAlpha(colors.accent, 0.35) }]} />
      <View style={[styles.ring, { width: size * 0.7, height: size * 0.7, borderRadius: size * 0.35, borderColor: withAlpha(colors.accent, 0.6) }]} />
      <View style={{ width: size * 0.38, height: size * 0.38, borderRadius: size * 0.19, backgroundColor: colors.accent }} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 1.5 },
});
