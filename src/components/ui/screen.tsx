import React from 'react';
import { RefreshControl, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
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
  /** false holds the page still (while something on it is being dragged). */
  scrollEnabled?: boolean;
  /** Called while the page is scrolled near its end (a list loads its next page). */
  onEndReached?: () => void;
};

/** A scrolling page on the theme background, inside the safe area. */
export function Screen({ children, onRefresh, refreshing = false, header, tabBarSpace, contentStyle, scrollEnabled = true, onEndReached }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: header ? 0 : insets.top }]}>
      {header}
      {/* With the keyboard up, the focused field scrolls above it (in step with the keyboard); drag down to close it. */}
      <KeyboardAwareScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarSpace ? tabSpace : Spacing.xl + insets.bottom },
          contentStyle,
        ]}
        scrollEnabled={scrollEnabled}
        onScroll={
          onEndReached
            ? (e) => {
                const n = e.nativeEvent;
                if (n.contentOffset.y + n.layoutMeasurement.height > n.contentSize.height - 600) onEndReached();
              }
            : undefined
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        bottomOffset={Spacing.lg}
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.text} /> : undefined
        }
      >
        {children}
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: Spacing.md, paddingTop: Spacing.md, gap: Spacing.md },
});
