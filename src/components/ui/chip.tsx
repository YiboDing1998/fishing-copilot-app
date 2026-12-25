import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Fonts, Radius, Spacing, useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = { label: string; selected?: boolean; onPress?: () => void; icon?: React.ReactNode; count?: number };

/** A filter, choice or suggestion: a white block that turns ink when it is the chosen one. */
export function Chip({ label, selected, onPress, icon, count }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          // The quiet line only shows where a chip sits on a white tile; on the page it disappears.
          borderColor: selected ? colors.primary : colors.border,
        },
        pressed && styles.pressed,
      ]}
    >
      {icon}
      <AppText style={[styles.label, { color: selected ? colors.onPrimary : colors.text }]}>
        {label}
      </AppText>
      {count !== undefined ? (
        <AppText variant="small" style={{ color: selected ? colors.onPrimary : colors.textSecondary }}>
          {count}
        </AppText>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: Spacing.sm + 6,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  label: { fontFamily: Fonts.bold, fontSize: 13.5 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
});
