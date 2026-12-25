import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { ArrowUp } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Block, Radius, useTheme } from '@/theme';

/** The send button of a composer: a round ink button with a lime arrow; grey while there is nothing to send. */
export function SendButton({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  const { t } = useTranslation();
  const { colors, resolvedMode } = useTheme();
  const arrow = disabled ? colors.muted : resolvedMode === 'dark' ? colors.onPrimary : Block.lime;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={t('common.send')}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.button, { backgroundColor: disabled ? colors.surfaceRaised : colors.primary }, pressed && styles.pressed]}
    >
      <ArrowUp size={22} color={arrow} strokeWidth={3} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.94 }] },
});
