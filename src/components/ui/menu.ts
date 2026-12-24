import { ActionSheetIOS, Platform } from 'react-native';
import i18n from '@/i18n';
import { dialog } from './dialog';

export type MenuItem = { label: string; go: () => void; danger?: boolean };

/** A few actions to pick one from: the system's sheet on iPhone, the app's dialog elsewhere. */
export function menu(title: string, items: MenuItem[]) {
  const cancel = i18n.t('common.cancel');
  if (Platform.OS === 'ios') {
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [...items.map((i) => i.label), cancel],
        cancelButtonIndex: items.length,
        destructiveButtonIndex: items.map((i, k) => (i.danger ? k : -1)).filter((k) => k >= 0),
      },
      (k) => items[k]?.go(),
    );
    return;
  }
  dialog(title, undefined, [
    ...items.map((i) => ({ text: i.label, style: i.danger ? ('destructive' as const) : ('default' as const), onPress: i.go })),
    { text: cancel, style: 'cancel' as const },
  ]);
}
