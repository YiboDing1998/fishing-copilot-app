import React from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Radius, Spacing, useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = {
  title?: string;
  right?: React.ReactNode;
  children?: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
  accessibilityLabel?: string;
};

/** A rounded surface block with an optional title row. Pressable when onPress is given. */
export function Card({ title, right, children, onPress, style, accessibilityLabel }: Props) {
  const { colors } = useTheme();
  const body = (
    <>
      {title || right ? (
        <View style={styles.head}>
          {title ? (
            <AppText variant="h3" style={styles.title}>
              {title}
            </AppText>
          ) : null}
          {right}
        </View>
      ) : null}
      {children}
    </>
  );
  const surface = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style];
  if (!onPress) return <View style={surface}>{body}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [surface, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: Radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: Spacing.md, gap: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.sm },
  title: { flexShrink: 1 },
  pressed: { opacity: 0.85 },
});
