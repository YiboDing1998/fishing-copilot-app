import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { pushApi } from '@/services/api/push';

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

/** Why notifications cannot be turned on in this build (an i18n key), or null when they can. */
export function blocker(): string | null {
  // Expo Go on Android has no remote notifications since SDK 53; a development build does.
  if (Platform.OS === 'android' && Constants.executionEnvironment === 'storeClient') return 'push.needsBuild';
  // An Expo push token needs the EAS project id (app.json extra.eas.projectId, set by `eas init`).
  if (!projectId) return 'push.needsProject';
  return null;
}

async function token(): Promise<string> {
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

export async function isOn(): Promise<boolean> {
  return !blocker() && (await Notifications.getPermissionsAsync()).granted;
}

export async function turnOn(): Promise<void> {
  const why = blocker();
  if (why) throw new Error(why);
  if (!(await Notifications.requestPermissionsAsync()).granted) throw new Error('push.denied');
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Fishing Copilot', importance: AndroidImportance.HIGH });
  }
  await pushApi.appSubscribe(await token());
}

/** Off on a phone = this phone leaves the account; the system permission stays (only Settings can take it back). */
export async function turnOff(): Promise<void> {
  if (!blocker()) await pushApi.appUnsubscribe(await token());
}

/** After sign-in / at launch: a phone that allows notifications is registered for the account signed in now. */
export async function sync(): Promise<void> {
  if (await isOn()) await pushApi.appSubscribe(await token());
}

/** Tapped notifications (also the one that launched the app) → the link they carry ("/#/c/<id>", "/#/today"). */
export function onOpen(open: (link: string) => void): () => void {
  // Shown while the app is open too (the web app's service worker always shows them).
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  const last = Notifications.getLastNotificationResponse();
  if (last) open(String(last.notification.request.content.data?.url ?? ''));
  const sub = Notifications.addNotificationResponseReceivedListener((r) => open(String(r.notification.request.content.data?.url ?? '')));
  return () => sub.remove();
}
