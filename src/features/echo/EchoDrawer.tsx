import React, { useEffect, useState } from 'react';
import { Modal, PanResponder, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { ChevronRight, Fish, MapPin, Plus, ScanSearch, Settings2 } from 'lucide-react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { plansApi } from '@/services/api/plans';
import type { ConversationSummary } from '@/services/api/plan-types';
import { Radius, Spacing, useTheme, withAlpha } from '@/theme';
import { daysAgo } from '@/utils/dates';
import { EchoAvatar } from './EchoAvatar';

const OPEN = { duration: 380, dampingRatio: 0.86 };
const CLOSE_MS = 200;
// The drawer shows the latest chats only; "All history" opens the searchable list (/history).
const RECENT = 15;

type Props = { urgent: number; onClose: () => void };

/**
 * Echo's side drawer (the ☰ button): what to start (a plan, a catch, a fish ID), the followed spots, the latest
 * chats and the settings. Mounted while open; slides in from the left over everything, tab bar included. Tap
 * outside or drag it left to close.
 */
export function EchoDrawer({ urgent, onClose }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screen } = useWindowDimensions();
  const width = Math.min(Math.round(screen * 0.8), 340);
  const x = useSharedValue(-width);
  const [recent, setRecent] = useState<ConversationSummary[] | null>(null);

  useEffect(() => {
    x.set(withSpring(0, OPEN));
    plansApi.list('').then(
      (items) => setRecent(items.slice(0, RECENT)),
      () => setRecent([]),
    );
  }, [x]);

  // Slide out, then unmount.
  const close = (then?: () => void) => {
    x.set(withTiming(-width, { duration: CLOSE_MS }));
    setTimeout(() => {
      onClose();
      then?.();
    }, CLOSE_MS);
  };

  // Drag the panel left to close it; let go before a third of the way and it springs back.
  const [drag] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dx < -8 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_, g) => x.set(Math.min(0, g.dx)),
      onPanResponderRelease: (_, g) => (g.dx < -width / 3 || g.vx < -0.6 ? close() : x.set(withSpring(0, OPEN))),
    }),
  );

  const panel = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const scrim = useAnimatedStyle(() => ({ opacity: 1 + x.get() / width }));

  const go = (href: Href) => close(() => router.push(href));
  const ago = (u: number) => {
    const d = daysAgo(u);
    return d === 0 ? t('common.today') : d === 1 ? t('common.yesterday') : t('common.daysAgo', { count: d });
  };

  const actions = [
    { icon: Plus, label: t('echo.newPlan'), href: '/new' as Href },
    { icon: MapPin, label: t('following.title'), href: '/following' as Href, badge: urgent },
    { icon: Fish, label: t('log.title'), href: '/log' as Href },
    { icon: ScanSearch, label: t('fishId.title'), href: '/fish-id' as Href },
  ];

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => close()}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityRole="button" accessibilityLabel={t('common.close')} />
      </Animated.View>
      <Animated.View
        {...drag.panHandlers}
        style={[
          styles.panel,
          {
            width,
            paddingTop: insets.top + Spacing.sm,
            paddingBottom: insets.bottom + Spacing.sm,
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
          panel,
        ]}
      >
        <View style={styles.head}>
          <View style={[styles.portrait, { backgroundColor: colors.background, borderColor: withAlpha(colors.accent, 0.28) }]}>
            <EchoAvatar size={30} />
          </View>
          <View style={styles.flex}>
            <AppText variant="h2">Echo</AppText>
            <AppText variant="caption" tone="secondary">
              {t('echo.subtitle')}
            </AppText>
          </View>
        </View>

        <View style={styles.actions}>
          {actions.map((a) => (
            <Pressable
              key={a.label}
              onPress={() => go(a.href)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.action, { backgroundColor: pressed ? colors.surfaceRaised : 'transparent' }]}
            >
              <a.icon size={20} color={colors.text} />
              <AppText variant="body" style={styles.flex}>
                {a.label}
              </AppText>
              {a.badge ? (
                <View style={[styles.badge, { backgroundColor: colors.warn }]}>
                  <AppText variant="tiny" style={{ color: colors.onAccent }}>
                    {a.badge > 9 ? '9+' : a.badge}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>

        <View style={[styles.divider, { backgroundColor: colors.divider }]} />
        <AppText variant="kicker" tone="secondary" style={styles.section}>
          {t('echo.recent')}
        </AppText>
        <ScrollView style={styles.flex} contentContainerStyle={styles.recent}>
          {(recent ?? []).map((c) => (
            <Pressable
              key={c.id}
              onPress={() => go({ pathname: '/spot/[id]', params: { id: c.id } })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.chat, { backgroundColor: pressed ? colors.surfaceRaised : 'transparent' }]}
            >
              <AppText variant="body" numberOfLines={1}>
                {c.title}
              </AppText>
              <AppText variant="tiny" tone="secondary">
                {ago(c.updated)}
              </AppText>
            </Pressable>
          ))}
          {recent && !recent.length ? (
            <AppText variant="caption" tone="secondary" style={styles.chat}>
              {t('history.empty')}
            </AppText>
          ) : null}
          <Pressable onPress={() => go('/history')} accessibilityRole="button" style={styles.all}>
            <AppText variant="caption" tone="accent">
              {t('echo.allHistory')}
            </AppText>
            <ChevronRight size={16} color={colors.accentText} />
          </Pressable>
        </ScrollView>

        <View style={[styles.divider, { backgroundColor: colors.divider }]} />
        <Pressable
          onPress={() => go('/sources')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.action, { backgroundColor: pressed ? colors.surfaceRaised : 'transparent' }]}
        >
          <Settings2 size={20} color={colors.textSecondary} />
          <AppText variant="body" tone="secondary">
            {t('sources.title')}
          </AppText>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    paddingHorizontal: Spacing.sm,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderTopRightRadius: Radius.xxl,
    borderBottomRightRadius: Radius.xxl,
  },
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.sm, paddingVertical: Spacing.md },
  portrait: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: 2 },
  action: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.sm + 4, paddingVertical: 12, borderRadius: Radius.md },
  badge: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: Spacing.sm, marginHorizontal: Spacing.sm },
  section: { paddingHorizontal: Spacing.sm + 4, paddingVertical: Spacing.xs },
  recent: { gap: 2, paddingBottom: Spacing.sm },
  chat: { gap: 2, paddingHorizontal: Spacing.sm + 4, paddingVertical: 10, borderRadius: Radius.md },
  all: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: Spacing.sm + 4, paddingVertical: 10 },
});
