import { ActionSheetIOS, Alert, Platform } from 'react-native';
import i18n from '@/i18n';

export type MenuItem = { label: string; go: () => void; danger?: boolean };

/**
 * A short list of actions on a post, a comment or an angler: the system action sheet on iOS, a dialog on Android.
 * Android's dialog shows three buttons at most (two actions and Cancel): a longer menu needs a sheet of its own
 * before the app ships for Android (docs/decisions.md, 2026-12-25).
 */
export function showMenu(items: MenuItem[]) {
  const t = i18n.t.bind(i18n);
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [...items.map((i) => i.label), t('common.cancel')],
        cancelButtonIndex: items.length,
        destructiveButtonIndex: items.map((i, k) => (i.danger ? k : -1)).filter((k) => k >= 0),
      },
      (k) => items[k]?.go(),
    );
    return;
  }
  Alert.alert(t('posts.more'), undefined, [
    ...items.map((i) => ({ text: i.label, style: i.danger ? ('destructive' as const) : ('default' as const), onPress: i.go })),
    { text: t('common.cancel'), style: 'cancel' as const },
  ]);
}
