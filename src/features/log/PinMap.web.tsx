import React, { forwardRef, useImperativeHandle } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { useTheme } from '@/theme';

export type PinMapHandle = { put: (lat: number, lon: number) => void };
type Props = { point: { lat: number; lon: number } | null; start: { lat: number; lon: number; delta: number }; onPick: (lat: number, lon: number) => void };

/** The web build has no native map: the point comes from the photo or "My location". */
export const PinMap = forwardRef<PinMapHandle, Props>(function PinMap({ point }, ref) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  useImperativeHandle(ref, () => ({ put: () => undefined }));
  return (
    <View style={[styles.map, { backgroundColor: colors.surfaceRaised }]}>
      <AppText variant="small" tone="secondary">
        {point ? `${point.lat.toFixed(4)}, ${point.lon.toFixed(4)}` : t('map.webNote')}
      </AppText>
    </View>
  );
});

const styles = StyleSheet.create({ map: { height: 120, borderRadius: 14, alignItems: 'center', justifyContent: 'center' } });
