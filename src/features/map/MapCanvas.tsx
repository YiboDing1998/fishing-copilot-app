import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import type { Box, Point, WaterCard } from '@/services/api/map';
import { useTheme } from '@/theme';
import { waterTone } from './tone';

export type MapCanvasHandle = { goTo: (p: Point) => void };
type Props = {
  initial: Region;
  waters: WaterCard[];
  selected: string | null;
  onView: (box: Box) => void;
  onSelect: (id: string | null) => void;
};

export function toBox(r: Region): Box {
  return {
    west: r.longitude - r.longitudeDelta / 2,
    east: r.longitude + r.longitudeDelta / 2,
    south: r.latitude - r.latitudeDelta / 2,
    north: r.latitude + r.latitudeDelta / 2,
  };
}

/** The native map (Apple Maps on iOS, Google Maps on Android) with a pin per water in view. */
export const MapCanvas = forwardRef<MapCanvasHandle, Props>(function MapCanvas({ initial, waters, selected, onView, onSelect }, ref) {
  const { colors, resolvedMode } = useTheme();
  const map = useRef<MapView>(null);
  useImperativeHandle(ref, () => ({
    goTo: (p) => map.current?.animateToRegion({ latitude: p.lat, longitude: p.lng, latitudeDelta: 0.6, longitudeDelta: 0.6 }, 400),
  }));
  const pin = { go: colors.go, ok: colors.ok, warn: colors.warn, bad: colors.bad, muted: colors.muted };
  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialRegion={initial}
      onRegionChangeComplete={(r) => onView(toBox(r))}
      onPress={() => onSelect(null)}
      showsUserLocation
      showsMyLocationButton={false}
      userInterfaceStyle={resolvedMode}
      toolbarEnabled={false}
    >
      {waters.map((w) => (
        <Marker
          key={w.id}
          identifier={w.id}
          coordinate={{ latitude: w.location.lat, longitude: w.location.lng }}
          pinColor={selected === w.id ? colors.accent : pin[waterTone(w)]}
          onPress={(e) => {
            e.stopPropagation();
            onSelect(w.id);
          }}
          tracksViewChanges={false}
        />
      ))}
    </MapView>
  );
});
