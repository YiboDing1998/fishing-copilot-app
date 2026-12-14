import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme';
import { AppText } from './app-text';

type Props = {
  title: string;
  children: React.ReactNode;
  /** 'bottom' slides up over Echo (New plan, Following); 'left' is the Plans drawer (the web app's .sheet / .drawer). */
  side?: 'bottom' | 'left';
  /** A bottom sheet as tall as it may be (88%), as New plan. */
  tall?: boolean;
};

/**
 * A page shown as a sheet over the screen under it, as the web app's sheets over Echo: dimmed background (tap it
 * to close), a panel with a close button and the title on top. The route is a transparent modal (src/app/_layout.tsx).
 */
export function SheetPage({ title, children, side = 'bottom', tall }: Props) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const left = side === 'left';
  return (
    <View style={[styles.fill, left ? styles.alignLeft : styles.alignBottom]}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(4, 9, 9, 0.55)' }]} onPress={close} accessibilityLabel={t('common.close')} />
      <View
        style={[
          styles.panel,
          { backgroundColor: colors.sheet },
          left ? [styles.drawer, { paddingTop: insets.top + 8 }] : [styles.sheet, tall && styles.tall, { paddingBottom: insets.bottom + 24 }],
        ]}
      >
        <View style={[styles.head, { backgroundColor: colors.sheet }]}>
          <Pressable
            onPress={close}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            style={[styles.close, { backgroundColor: colors.surfaceRaised }]}
          >
            <X size={20} color={colors.text} />
          </Pressable>
          <AppText style={styles.title}>{title}</AppText>
        </View>
        <ScrollView style={left ? styles.fill : undefined} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  alignBottom: { justifyContent: 'flex-end', alignItems: 'center' },
  alignLeft: { justifyContent: 'flex-start', alignItems: 'stretch', flexDirection: 'row' },
  panel: { shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 25, elevation: 12 },
  sheet: { width: '100%', maxWidth: 720, maxHeight: '88%', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 18, paddingTop: 8 },
  tall: { height: '88%' },
  drawer: { width: '88%', maxWidth: 400, height: '100%', borderTopRightRadius: 22, borderBottomRightRadius: 22, paddingHorizontal: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, paddingBottom: 12 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, fontWeight: '700' },
  body: { paddingBottom: 8 },
});
