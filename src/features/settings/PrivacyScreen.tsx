import React, { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { Ban, FileText, Fish, MapPin, Sparkles } from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { SectionTitle } from '@/components/ui/section-title';
import { currentLocale } from '@/i18n';
import { DM_FROM } from '@/services/api/messages';
import { prefs } from '@/storage';
import { useTheme } from '@/theme';
import { LOCATION_OFF, sendLocation } from '../echo/RemindersIntro';
import { Loaded } from './Loaded';
import { useDmFrom, useForgetLocation, usePersonalize, useReminderPrefs, useSetDmFrom, useSetPersonalize } from './queries';

/**
 * Privacy: who may message me, who I blocked, whether my log tailors my plans, and the rough location the reminders
 * use. The location switch is this phone's (it decides whether the phone sends anything); the rest is the account's.
 */
export function PrivacyScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const from = useDmFrom();
  const setFrom = useSetDmFrom();
  const personalize = usePersonalize();
  const setPersonalize = useSetPersonalize();
  const reminders = useReminderPrefs();
  const forget = useForgetLocation();
  const [sendsLocation, setSendsLocation] = useState(() => !prefs.get(LOCATION_OFF));

  const toggleLocation = async (on: boolean) => {
    setSendsLocation(on);
    if (!on) {
      prefs.set(LOCATION_OFF, '1');
      // Off also forgets what the server already has. If that cannot be done now, the switch goes back on, so it
      // never says "off" while the server still holds a location.
      forget.mutate(undefined, {
        onError: () => {
          prefs.remove(LOCATION_OFF);
          setSendsLocation(true);
        },
      });
      return;
    }
    prefs.remove(LOCATION_OFF);
    if (!(await Location.requestForegroundPermissionsAsync()).granted) {
      Alert.alert(t('settings.privacy.locationDenied'), t('settings.privacy.locationDeniedText'));
      return;
    }
    sendLocation().then(
      () => queryClient.invalidateQueries({ queryKey: ['reminders', 'prefs'] }),
      (err: Error) => Alert.alert(t('common.error'), err.message),
    );
  };

  return (
    <Screen header={<NavHeader title={t('settings.privacy.title')} />}>
      <SectionTitle title={t('settings.privacy.dm')} />
      <Loaded query={from}>
        {(current) => (
          <RowGroup>
            {DM_FROM.map((who) => (
              <RowItem key={who} title={t(`settings.privacy.from.${who}`)} selected={current === who} onPress={() => setFrom.mutate(who)} />
            ))}
          </RowGroup>
        )}
      </Loaded>
      <AppText variant="small" tone="secondary">
        {t('settings.privacy.dmNote')}
      </AppText>
      <RowGroup>
        <RowItem
          icon={<Ban size={18} color={colors.text} />}
          title={t('settings.blocked.title')}
          subtitle={t('settings.blocked.sub')}
          onPress={() => router.push('/settings/blocked')}
        />
      </RowGroup>

      <SectionTitle title={t('settings.privacy.data')} />
      <RowGroup>
        {personalize.data ? (
          <RowItem
            icon={<Fish size={18} color={colors.text} />}
            title={t('settings.privacy.personalize')}
            subtitle={t('settings.privacy.personalizeSub')}
            value={personalize.data.personalize}
            onValueChange={(on) => setPersonalize.mutate(on)}
          />
        ) : null}
        <RowItem
          icon={<MapPin size={18} color={colors.text} />}
          title={t('settings.privacy.location')}
          subtitle={t('settings.privacy.locationSub')}
          value={sendsLocation}
          onValueChange={(on) => void toggleLocation(on)}
        />
      </RowGroup>
      {reminders.data ? (
        <AppText variant="small" tone="secondary">
          {reminders.data.location
            ? t(reminders.data.location.state ? 'settings.privacy.locationSaved' : 'settings.privacy.locationSavedNoState', {
                state: reminders.data.location.state,
                date: new Date((reminders.data.location.at ?? 0) * 1000).toLocaleDateString(currentLocale(), { month: 'short', day: 'numeric' }),
              })
            : t('settings.privacy.locationNone')}
        </AppText>
      ) : null}

      <RowGroup>
        <RowItem
          icon={<Sparkles size={18} color={colors.text} />}
          title={t('settings.privacy.memory')}
          subtitle={t('settings.privacy.memorySub')}
          onPress={() => router.push('/settings/echo')}
        />
        <RowItem
          icon={<FileText size={18} color={colors.text} />}
          title={t('settings.legal.privacy.title')}
          onPress={() => router.push('/settings/legal/privacy')}
        />
      </RowGroup>
    </Screen>
  );
}
