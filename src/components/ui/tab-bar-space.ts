import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The tab bar's height above the home indicator (src/components/app/tab-bar.tsx; the web app's .tabbar). */
export const TAB_BAR_HEIGHT = 65;

/**
 * Room a tab screen leaves at its bottom so its last content and its floating buttons stay above the tab bar,
 * which is docked to the bottom edge over the screen.
 */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + insets.bottom;
}
