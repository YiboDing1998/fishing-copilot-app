import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Map, Sparkles, User, Users } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { TAB_BAR_HEIGHT } from '@/components/ui/tab-bar-space';
import { useTheme } from '@/theme';

const TABS = {
  index: { icon: Sparkles, label: 'tabs.echo' },
  map: { icon: Map, label: 'tabs.map' },
  community: { icon: Users, label: 'tabs.community' },
  me: { icon: User, label: 'tabs.me' },
} as const;

/**
 * Bottom tabs as in the web app (owner 12/10): Echo, Map, Community, Profile — four equal tabs docked to the bottom
 * edge, icon over label, the open one in the accent color.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => r.name in TABS);
  const active = routes.findIndex((r) => r.key === state.routes[state.index]?.key);

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + 6, backgroundColor: colors.tabBar, borderTopColor: colors.divider }]}>
      {routes.map((route, index) => {
        const tab = TABS[route.name as keyof typeof TABS];
        const focused = index === active;
        const color = focused ? colors.accentText : '#B9C9C2';
        const Icon = tab.icon;
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (focused || event.defaultPrevented) return;
          navigateToTab(route.key);
        };
        return (
          <Pressable key={route.key} onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: focused }} style={styles.item}>
            <Icon size={22} color={color} strokeWidth={focused ? 2.1 : 1.8} />
            <AppText numberOfLines={1} style={[styles.label, { color }]}>
              {t(tab.label)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    paddingTop: 6,
    paddingHorizontal: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  item: { flex: 1, height: TAB_BAR_HEIGHT - 9, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, lineHeight: 17, fontWeight: '500' },
});
