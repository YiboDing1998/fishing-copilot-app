import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTheme } from '@/theme';
import { AppText } from './app-text';

/** The web app's compact lime button (.pt-add); `pill` is the round one in a page's top bar (.pf-save). */
export function LimeButton({ label, onPress, disabled, pill }: { label: string; onPress: () => void; disabled?: boolean; pill?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, pill ? styles.pill : null, { backgroundColor: colors.accent }, (pressed || disabled) && styles.dim]}
    >
      <AppText tone="onAccent" style={[styles.label, pill ? styles.pillLabel : null]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16 },
  pill: { borderRadius: 999, paddingVertical: 7 },
  dim: { opacity: 0.6 },
  label: { fontSize: 14, lineHeight: 21, fontWeight: '700' },
  pillLabel: { fontSize: 15, lineHeight: 22 },
});
