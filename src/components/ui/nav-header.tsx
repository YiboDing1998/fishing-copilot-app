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
          borderBottomColor: colors.divider,
          backgroundColor: colors.background,
        },
      ]}
    >
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={10} style={styles.back}>
        <ChevronLeft size={24} color={colors.text} />
      </Pressable>
      {title || subtitle ? (
        <View style={styles.titles}>
          <AppText variant="h3" numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="small" tone="secondary" numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {title || subtitle ? right : <View style={styles.titles}>{right}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingBottom: Spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  back: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titles: { flex: 1 },
});
