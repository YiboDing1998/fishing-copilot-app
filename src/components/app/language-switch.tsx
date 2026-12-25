import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { currentLanguage, setLanguage } from '@/i18n';
import { Fonts, Radius, useTheme } from '@/theme';

/** EN / 中文 toggle: shows the language you would switch to. */
export function LanguageSwitch() {
  const { colors } = useTheme();
  useTranslation(); // re-render on language change
  const zh = currentLanguage() === 'zh';
  return (
    <Pressable
      onPress={() => setLanguage(zh ? 'en' : 'zh')}
      accessibilityRole="button"
      accessibilityLabel="Language / 语言"
      style={[styles.pill, { backgroundColor: colors.surface }]}
    >
      <AppText variant="caption" style={styles.label}>
        {zh ? 'EN' : '中文'}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: Radius.md },
  label: { fontFamily: Fonts.bold },
});
