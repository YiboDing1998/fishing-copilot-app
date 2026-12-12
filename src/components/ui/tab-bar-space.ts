import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The floating tab bar's height (src/components/app/tab-bar.tsx). */
export const TAB_BAR_HEIGHT = 64;

/** Where the floating tab bar sits above the screen's bottom edge (over the home indicator on iPhones). */
export function tabBarBottom(insetBottom: number) {
  return insetBottom ? insetBottom - 8 : 12;
}

/**
 * Room a tab screen leaves at its bottom so its last content and its floating buttons stay above the tab bar.
 * The bar floats over the screen (its glass shows what scrolls under it), so every tab screen reads this.
 */
export function useTabBarSpace() {
  const insets = useSafeAreaInsets();
  return tabBarBottom(insets.bottom) + TAB_BAR_HEIGHT + 12;
}
