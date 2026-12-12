import React, { forwardRef, useEffect, useImperativeHandle } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import type { Box, Point, WaterCard } from '@/services/api/map';
import { Spacing, useTheme } from '@/theme';

export type MapCanvasHandle = { goTo: (p: Point) => void };
type Region = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };
type Props = { initial: Region; waters: WaterCard[]; selected: string | null; onView: (box: Box) => void; onSelect: (id: string | null) => void };

export function toBox(r: Region): Box {
  return { west: r.longitude - r.longitudeDelta / 2, east: r.longitude + r.longitudeDelta / 2, south: r.latitude - r.latitudeDelta / 2, north: r.latitude + r.latitudeDelta / 2 };
}

/** The web build has no native map: it lists the waters around the starting view instead. */
export const MapCanvas = forwardRef<MapCanvasHandle, Props>(function MapCanvas({ initial, onView }, ref) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  useImperativeHandle(ref, () => ({ goTo: () => undefined }));
  useEffect(() => onView(toBox(initial)), [initial, onView]);
  return (
    <View style={[StyleSheet.absoluteFill, styles.box, { backgroundColor: colors.surface }]}>
      <AppText tone="secondary">{t('map.webNote')}</AppText>
    </View>
  );
});

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center', padding: Spacing.lg } });
