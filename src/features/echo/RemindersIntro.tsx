import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { echoApi } from '@/services/api/echo';
import { prefs } from '@/storage';
import { Block, Radius, Spacing, useTheme } from '@/theme';

/** Per device as well as per account: a reinstalled app asks again (the web app's rule). */
export const INTRO_SEEN = 'reminders.introSeen';
const KINDS = [
  { key: 'spot', color: Block.lime },
  { key: 'license', color: '#FFC94A' },
  { key: 'season', color: Block.peri },
  { key: 'trip', color: Block.pink },
] as const;

/** Set when Settings > Privacy has "reminders use my rough location" off: the phone then never sends where it is. */
export const LOCATION_OFF = 'reminders.locationOff';

/**
 * The answer on the first-run guide. "Allow location" and "Not now" are the same choice as the switch in
 * Settings > Privacy: after "Not now" the phone sends nothing, even once the map or Nearby has the phone's permission,
 * and the server is asked to forget what the account sent before (from another phone, or before a reinstall), so the
 * switch does not say off while the server still uses a location.
 */
export async function chooseLocation(allow: boolean): Promise<void> {
  if (allow) return prefs.remove(LOCATION_OFF);
  prefs.set(LOCATION_OFF, '1');
  await echoApi.setReminderPrefs({ forget_location: true }).catch(() => undefined);
}

/** Sends the rough location the reminders use, when the phone and the privacy setting allow it; silent otherwise. */
export async function sendLocation(): Promise<void> {
  if (prefs.get(LOCATION_OFF)) return;
  const perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted) return;
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
  // Finding the phone takes seconds, and the switch may have been turned off meanwhile: then nothing is sent.
  if (prefs.get(LOCATION_OFF)) return;
  await echoApi.setReminderPrefs({ location: { latitude: pos.coords.latitude, longitude: pos.coords.longitude } });
  // Turned off while the location was on its way: the server may have taken "forget" first, so it is told again.
  if (prefs.get(LOCATION_OFF)) await echoApi.setReminderPrefs({ forget_location: true });
}

/**
 * First run: what Echo keeps track of (followed spots, licenses, seasons, trips) and the location it needs for the
 * license calendar and the seasons nearby. Reminders show in Echo; phone notifications need the server's push for the
 * app (see docs/decisions.md).
 */
export function RemindersIntro({ visible, onDone }: { visible: boolean; onDone: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const finish = async (allow: boolean) => {
    prefs.set(INTRO_SEEN, '1');
    // The choice is on the phone at once; after "Not now" the server forgets while the rest goes on.
    const chosen = chooseLocation(allow);
    if (allow && (await Location.requestForegroundPermissionsAsync()).granted) await sendLocation().catch(() => undefined);
    await Promise.all([chosen, echoApi.setReminderPrefs({ onboarded: true }).catch(() => undefined)]);
    onDone();
  };
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => void finish(false)}>
      <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top + Spacing.lg, paddingBottom: insets.bottom + Spacing.md }]}>
        <View style={styles.stack}>
          {KINDS.map((k) => (
            <View key={k.key} style={[styles.notif, { backgroundColor: colors.surface }]}>
              <View style={styles.flex}>
                <View style={[styles.tag, { backgroundColor: k.color }]}>
                  <AppText variant="tiny" style={styles.tagText}>
                    {t(`intro.${k.key}.tag`)}
                  </AppText>
                </View>
                <AppText variant="body">{t(`intro.${k.key}.title`)}</AppText>
                <AppText variant="small" tone="secondary">
                  {t(`intro.${k.key}.text`)}
                </AppText>
              </View>
            </View>
          ))}
        </View>
        <AppText variant="h1">{t('intro.head')}</AppText>
        <AppText tone="secondary">{t('intro.tail')}</AppText>
        <View style={styles.grow} />
        <Button label={t('intro.cta')} onPress={() => void finish(true)} />
        <Button variant="ghost" label={t('intro.later')} onPress={() => void finish(false)} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: Spacing.lg, gap: Spacing.sm },
  stack: { gap: Spacing.sm, marginBottom: Spacing.lg },
  notif: { flexDirection: 'row', gap: Spacing.sm, borderRadius: Radius.xl - 4, padding: Spacing.sm + 6 },
  tag: { alignSelf: 'flex-start', borderRadius: Radius.sm - 2, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 2 },
  tagText: { color: Block.ink },
  flex: { flex: 1, gap: 3 },
  grow: { flex: 1 },
});
