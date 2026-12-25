import React from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Block, Fonts, Radius, useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = {
  /** Read out by screen readers; the button shows only an icon. */
  label: string;
  onPress: () => void;
  children: React.ReactNode;
  /** An ink outline, for buttons that float over a map or a picture. */
  outlined?: boolean;
  /** A count in the corner (unread, due). */
  badge?: number;
  style?: StyleProp<ViewStyle>;
};

export const TOOL_BUTTON_SIZE = 46;

/** A white square button with soft corners holding one icon: back, close and the tools in a page's top corners. */
export function ToolButton({ label, onPress, children, outlined, badge = 0, style }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.surface, borderColor: colors.text, borderWidth: outlined ? 2.5 : 0 },
        pressed && styles.pressed,
        style,
      ]}
    >
      {children}
      {badge > 0 ? (
        <View style={[styles.badge, { borderColor: colors.surface }]}>
          <AppText style={styles.badgeText}>{badge > 9 ? '9+' : badge}</AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: TOOL_BUTTON_SIZE, height: TOOL_BUTTON_SIZE, borderRadius: Radius.lg - 2, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.95 }] },
  badge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Block.coral,
  },
  badgeText: { fontFamily: Fonts.black, fontSize: 10.5, lineHeight: 13, color: Block.ink },
});
