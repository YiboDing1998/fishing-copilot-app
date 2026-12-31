import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Camera, MapPin, Settings } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { NavHeader } from '@/components/ui/nav-header';
import { RowGroup, RowItem } from '@/components/ui/row-item';
import { Screen } from '@/components/ui/screen';
import { useTheme } from '@/theme';

// What the app asks the phone for, and nothing else: no contacts, microphone or background location. Photos are not
// here: they are picked in the system's own picker, which hands over only the ones chosen and needs no permission.
// Asking for the photo library would give the app every photo on the phone for nothing.
const KINDS = ['location', 'camera'] as const;
type Kind = (typeof KINDS)[number];
type Access = { granted: boolean; canAskAgain: boolean };
const ICONS = { location: MapPin, camera: Camera };
const CHECK: Record<Kind, () => Promise<Access>> = {
  location: Location.getForegroundPermissionsAsync,
  camera: ImagePicker.getCameraPermissionsAsync,
};
const ASK: Record<Kind, () => Promise<Access>> = {
  location: Location.requestForegroundPermissionsAsync,
  camera: ImagePicker.requestCameraPermissionsAsync,
};
// The phone's own settings page for this app; a browser has none.
const openSystem = Platform.select({ web: undefined, default: () => Linking.openSettings() });

/**
 * System permissions: what the phone lets the app use, and why the app wants it. A permission the phone has not been
 * asked for yet is asked here; one already answered can only be changed in the phone's own settings.
 */
export function PermissionsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [access, setAccess] = useState<Record<Kind, Access> | null>(null);

  const read = useCallback(async () => {
    const [location, camera] = await Promise.all(KINDS.map((kind) => CHECK[kind]()));
    setAccess({ location, camera });
  }, []);
  useFocusEffect(
    useCallback(() => {
      void read();
    }, [read]),
  );
  useEffect(() => {
    // Back from the phone's settings: show what was changed there.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void read();
    });
    return () => sub.remove();
  }, [read]);

  const change = async (kind: Kind) => {
    const now = access?.[kind];
    if (now && !now.granted && now.canAskAgain) await ASK[kind]();
    else await openSystem?.();
    await read();
  };

  return (
    <Screen header={<NavHeader title={t('settings.permissions.title')} />}>
      <AppText tone="secondary">{t('settings.permissions.intro')}</AppText>
      <RowGroup>
        {KINDS.map((kind) => {
          const Icon = ICONS[kind];
          const state = access?.[kind];
          return (
            <RowItem
              key={kind}
              icon={<Icon size={18} color={colors.text} />}
              title={t(`settings.permissions.${kind}.title`)}
              subtitle={t(`settings.permissions.${kind}.sub`)}
              right={
                state ? (
                  <AppText variant="caption" tone={state.granted ? 'ok' : 'secondary'}>
                    {t(state.granted ? 'settings.permissions.on' : state.canAskAgain ? 'settings.permissions.notAsked' : 'settings.permissions.off')}
                  </AppText>
                ) : undefined
              }
              onPress={() => void change(kind)}
            />
          );
        })}
      </RowGroup>
      {openSystem ? (
        <RowGroup>
          <RowItem
            icon={<Settings size={18} color={colors.text} />}
            title={t('settings.permissions.openSystem')}
            subtitle={t('settings.permissions.openSystemSub')}
            onPress={() => void openSystem()}
          />
        </RowGroup>
      ) : null}
    </Screen>
  );
}
