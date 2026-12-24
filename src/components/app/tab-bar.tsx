import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Map, Sparkles, User, Users } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { TAB_BAR_HEIGHT } from '@/components/ui/tab-bar-space';
import { Skin, useTheme } from '@/theme';

const TABS = {
  index: { icon: Sparkles, label: 'tabs.echo' },
  map: { icon: Map, label: 'tabs.map' },
  community: { icon: Users, label: 'tabs.community' },
  me: { icon: User, label: 'tabs.me' },
} as const;

/**
 * Bottom tabs as in the web app (owner 12/10): Echo, Map, Community, Profile — four equal blocks in a black bar at
 * the bottom, icon over label, the open one white.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => r.name in TABS);
  const active = routes.findIndex((r) => r.key === state.routes[state.index]?.key);

  return (
    <View style={[styles.dock, { paddingBottom: insets.bottom + 6, backgroundColor: colors.background }]}>
      <View style={[styles.bar, { backgroundColor: colors.tabBar }]}>
        {routes.map((route, index) => {
          const tab = TABS[route.name as keyof typeof TABS];
          const focused = index === active;
          const color = focused ? colors.text : Skin.onInk;
          const Icon = tab.icon;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (focused || event.defaultPrevented) return;
            navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              style={[styles.item, { backgroundColor: focused ? colors.surface : Skin.inkSoft }]}
            >
              <Icon size={22} color={color} strokeWidth={focused ? 2.1 : 1.8} />
              <AppText numberOfLines={1} style={[styles.label, { color }]}>
                {t(tab.label)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 12, paddingTop: 4 },
  bar: { flexDirection: 'row', gap: 4, padding: 5, borderRadius: 24 },
  item: { flex: 1, height: TAB_BAR_HEIGHT - 20, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, lineHeight: 15, fontWeight: '700' },
});
