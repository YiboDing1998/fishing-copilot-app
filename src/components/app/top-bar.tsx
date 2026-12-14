import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { useTheme } from '@/theme';
import { LanguageSwitch } from './language-switch';

/** The web app's top bar on Community and Profile: ◈ Fishing Copilot on the left, the language switch on the right. */
export function TopBar() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top + 8, backgroundColor: colors.tabBar, borderBottomColor: colors.divider }]}>
      <View style={styles.brand}>
        <AppText style={[styles.mark, { color: colors.accent }]}>◈</AppText>
        <AppText style={styles.title}>{t('app.brand')}</AppText>
      </View>
      <LanguageSwitch />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { fontSize: 20, lineHeight: 22 },
  title: { fontSize: 15, fontWeight: '700', letterSpacing: 0.3 },
});
