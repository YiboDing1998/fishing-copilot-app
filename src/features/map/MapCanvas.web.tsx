import React, { forwardRef, useEffect, useImperativeHandle } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { Spacing, useTheme } from '@/theme';
import type { CanvasHandle, CanvasProps } from './map-types';

/** The web build has no native map; the phone app draws the real one. */
export const MapCanvas = forwardRef<CanvasHandle, CanvasProps>(function MapCanvas({ initial, onRegion }, ref) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  useImperativeHandle(ref, () => ({ goTo: () => undefined }));
  useEffect(() => onRegion(initial), [initial, onRegion]);
  return (
    <View style={[StyleSheet.absoluteFill, styles.box, { backgroundColor: colors.surface }]}>
      <AppText tone="secondary">{t('map.webNote')}</AppText>
    </View>
  );
});

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center', padding: Spacing.lg } });
