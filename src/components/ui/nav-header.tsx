import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Spacing, useTheme } from '@/theme';
import { AppText } from './app-text';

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
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={10} style={styles.back}>
        <ChevronLeft size={24} color={colors.text} />
      </Pressable>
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
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingRight: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titles: { flex: 1 },
  title: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2 },
  right: { alignItems: 'flex-end', justifyContent: 'center' },
});
