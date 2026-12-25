import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Fonts, Radius, Spacing, useTheme } from '@/theme';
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

/**
 * primary: the ink block (the one main action of a page or sheet). secondary: white with an ink outline, so it reads
 * on the page and on a white tile alike. ghost and danger: text only.
 */
export function Button({ label, onPress, variant = 'primary', disabled, loading, icon, small, style }: Props) {
  const { colors } = useTheme();
  const bg = { primary: colors.primary, secondary: colors.surface, ghost: 'transparent', danger: 'transparent' }[variant];
  const fg = { primary: colors.onPrimary, secondary: colors.text, ghost: colors.accentText, danger: colors.bad }[variant];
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
        { backgroundColor: bg, borderColor: variant === 'secondary' ? colors.text : 'transparent' },
        off && { opacity: 0.5 },
        pressed && !off && styles.pressed,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} size="small" /> : null}
      {!loading && icon ? <View>{icon}</View> : null}
      <AppText style={[small ? styles.smallLabel : styles.label, { color: fg }]}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: Radius.lg,
    borderWidth: 2,
    paddingHorizontal: Spacing.md + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  small: { minHeight: 40, paddingHorizontal: Spacing.sm + 6, borderRadius: Radius.md, gap: 6 },
  label: { fontFamily: Fonts.black, fontSize: 16 },
  smallLabel: { fontFamily: Fonts.bold, fontSize: 13.5 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.97 }] },
});
