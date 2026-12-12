import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Radius, Spacing, useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  small?: boolean;
  style?: ViewStyle;
};

export function Button({ label, onPress, variant = 'primary', disabled, loading, icon, small, style }: Props) {
  const { colors } = useTheme();
  const bg = { primary: colors.accent, secondary: colors.surfaceRaised, ghost: 'transparent', danger: 'transparent' }[variant];
  const fg = { primary: colors.onAccent, secondary: colors.text, ghost: colors.accentText, danger: colors.bad }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={({ pressed }) => [
        styles.base,
        small && styles.small,
        { backgroundColor: bg, borderColor: variant === 'secondary' ? colors.border : 'transparent' },
        off && { opacity: 0.5 },
        pressed && !off && styles.pressed,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} size="small" /> : null}
      {!loading && icon ? <View>{icon}</View> : null}
      <AppText variant={small ? 'caption' : 'body'} style={{ color: fg, fontWeight: '700' }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  small: { minHeight: 36, paddingHorizontal: Spacing.sm + 6, borderRadius: Radius.full, gap: 6 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.97 }] },
});
