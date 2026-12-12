import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Radius, Spacing, useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = { label: string; selected?: boolean; onPress?: () => void; icon?: React.ReactNode; count?: number };

/** A pill: filter, choice or suggestion. */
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
          backgroundColor: selected ? colors.accentSoft : colors.surfaceRaised,
          borderColor: selected ? colors.accent : colors.border,
        },
        pressed && { opacity: 0.8 },
      ]}
    >
      {icon}
      <AppText variant="caption" style={{ color: selected ? colors.accentText : colors.text }}>
        {label}
      </AppText>
      {count !== undefined ? (
        <AppText variant="small" tone="secondary">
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
    minHeight: 36,
    paddingHorizontal: Spacing.sm + 6,
    borderRadius: Radius.full,
    borderWidth: 1,
  },
});
