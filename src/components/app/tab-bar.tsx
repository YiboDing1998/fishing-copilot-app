import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Map, Sparkles, User, Users } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { useTheme } from '@/theme';

const TABS = {
  index: { icon: Sparkles, label: 'tabs.echo' },
  map: { icon: Map, label: 'tabs.map' },
  community: { icon: Users, label: 'tabs.community' },
  me: { icon: User, label: 'tabs.me' },
} as const;

/** Bottom tabs: Echo (the copilot), Map, Community, Me. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { backgroundColor: colors.tabBar, borderTopColor: colors.divider, paddingBottom: insets.bottom || 10 }]}>
      {state.routes.map((route, index) => {
        const tab = TABS[route.name as keyof typeof TABS];
        if (!tab) return null;
        const focused = state.index === index;
        const Icon = tab.icon;
        const color = focused ? colors.accentText : colors.textSecondary;
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={t(tab.label)}
            style={styles.item}
          >
            <Icon size={22} color={color} strokeWidth={focused ? 2.2 : 1.8} />
            <AppText variant="tiny" style={{ color }}>
              {t(tab.label)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 3, minHeight: 48 },
});
