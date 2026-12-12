import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing, useTheme } from '@/theme';
import { useTabBarSpace } from './tab-bar-space';

type Props = {
  children: React.ReactNode;
  /** Pull to refresh; omit for pages with nothing to reload. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Fixed header above the scroll area (e.g. NavHeader). */
  header?: React.ReactNode;
  /** Extra bottom space so content clears the floating tab bar. */
  tabBarSpace?: boolean;
  contentStyle?: ScrollViewProps['contentContainerStyle'];
};

/** A scrolling page on the theme background, inside the safe area. */
export function Screen({ children, onRefresh, refreshing = false, header, tabBarSpace, contentStyle }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: header ? 0 : insets.top }]}>
      {header}
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarSpace ? tabSpace : Spacing.xl + insets.bottom },
          contentStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        // iOS: the page makes room for the keyboard and scrolls the focused field above it; drag down to close it.
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} /> : undefined
        }
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: Spacing.md, paddingTop: Spacing.md, gap: Spacing.md },
});
