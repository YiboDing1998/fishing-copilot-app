import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useTheme } from '@/theme';

export type PinMapHandle = { put: (lat: number, lon: number) => void };
type Props = { point: { lat: number; lon: number } | null; start: { lat: number; lon: number; delta: number }; onPick: (lat: number, lon: number) => void };

/** Where the fish was caught: tap the map or drag the pin. */
export const PinMap = forwardRef<PinMapHandle, Props>(function PinMap({ point, start, onPick }, ref) {
  const { colors } = useTheme();
  const map = useRef<MapView>(null);
  useImperativeHandle(ref, () => ({
    put: (lat, lon) => map.current?.animateToRegion({ latitude: lat, longitude: lon, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 400),
  }));
  return (
    <MapView
      ref={map}
      style={styles.map}
      initialRegion={{ latitude: start.lat, longitude: start.lon, latitudeDelta: start.delta, longitudeDelta: start.delta }}
      onPress={(e) => onPick(e.nativeEvent.coordinate.latitude, e.nativeEvent.coordinate.longitude)}
      showsUserLocation
      toolbarEnabled={false}
    >
      {point ? (
        <Marker
          coordinate={{ latitude: point.lat, longitude: point.lon }}
          draggable
          pinColor={colors.accent}
          onDragEnd={(e) => onPick(e.nativeEvent.coordinate.latitude, e.nativeEvent.coordinate.longitude)}
        />
      ) : null}
    </MapView>
  );
});

const styles = StyleSheet.create({ map: { height: 220, borderRadius: 14 } });
