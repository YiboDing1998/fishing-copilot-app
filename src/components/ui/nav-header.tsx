import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Fonts, Spacing, useTheme } from '@/theme';
import { AppText } from './app-text';
import { ToolButton } from './tool-button';

type Props = {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
};

/** Top bar of a pushed page: back, title (and subtitle), an optional action on the right. */
export function NavHeader({ title, subtitle, right, onBack }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  return (
    <View
      style={[
        styles.bar,
        {
          paddingTop: insets.top + 6,
          backgroundColor: colors.background,
        },
      ]}
    >
      <ToolButton label={t('common.back')} onPress={back}>
        <ChevronLeft size={24} color={colors.text} />
      </ToolButton>
      {title || subtitle ? (
        <View style={styles.titles}>
          <AppText variant="h3" numberOfLines={1} style={styles.title}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="small" tone="secondary" numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      ) : null}
      <View style={[styles.right, !(title || subtitle) && styles.titles]}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  titles: { flex: 1 },
  title: { fontFamily: Fonts.black, fontSize: 20, lineHeight: 25, letterSpacing: -0.3 },
  right: { alignItems: 'flex-end', justifyContent: 'center' },
});
