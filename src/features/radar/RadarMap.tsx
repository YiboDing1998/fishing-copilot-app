import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker, Polygon } from 'react-native-maps';
import { MILES, ring } from './radar';
import type { RadarMapHandle, RadarMapProps } from './radar-types';

const STILL_MS = 1000;

/** The radar on the phone: the 50-mile circle, its middle, the pins (others coral, mine blue, a hidden spot as a ring). */
export const RadarMap = forwardRef<RadarMapHandle, RadarMapProps>(function RadarMap({ center, posts, chosen, bottom, onPost, onSettled, onCircle }, ref) {
  const map = useRef<MapView>(null);
  const touched = useRef(false);
  const still = useRef<ReturnType<typeof setTimeout> | null>(null);
  useImperativeHandle(ref, () => ({
    flyTo: (p, zoom) => {
      const delta = 360 / 2 ** zoom;
      map.current?.animateToRegion({ latitude: p.lat, longitude: p.lon, latitudeDelta: delta, longitudeDelta: delta }, 700);
    },
  }));
  // The circle on the screen, for the sweep: it was drawn at a fixed spot and turned outside the circle.
  const place = () => {
    const m = map.current;
    if (!m) return;
    Promise.all([
      m.pointForCoordinate({ latitude: center.lat, longitude: center.lon }),
      m.pointForCoordinate({ latitude: center.lat + MILES / 69.17, longitude: center.lon }),
    ]).then(([mid, top]) => onCircle({ x: mid.x, y: mid.y, r: Math.hypot(mid.x - top.x, mid.y - top.y) }), () => undefined);
  };
  useEffect(place);
  const span = ((MILES / 69.17) * 2.4) as number;
  return (
    <MapView
      ref={map}
      style={StyleSheet.absoluteFill}
      initialRegion={{ latitude: center.lat - span * 0.22, longitude: center.lon, latitudeDelta: span * 1.6, longitudeDelta: span }}
      mapPadding={{ top: 60, bottom, left: 0, right: 0 }}
      onMapReady={place}
      onRegionChange={place}
      onPanDrag={() => {
        touched.current = true;
        if (still.current) clearTimeout(still.current);
      }}
      onRegionChangeComplete={(r) => {
        if (!touched.current) return;
        touched.current = false;
        if (still.current) clearTimeout(still.current);
        still.current = setTimeout(() => onSettled({ lat: r.latitude, lon: r.longitude }), STILL_MS);
      }}
      toolbarEnabled={false}
    >
      <Polygon
        coordinates={ring(center).map(([lon, lat]) => ({ latitude: lat, longitude: lon }))}
        fillColor="rgba(122,91,208,0.09)"
        strokeColor="#5B3EA8"
        strokeWidth={1.6}
        lineDashPattern={[6, 4]}
      />
      <Circle center={{ latitude: center.lat, longitude: center.lon }} radius={600} fillColor="#4B2E83" strokeColor="#fff" strokeWidth={2} />
      {posts
        .filter((p) => p.lat != null && p.lon != null)
        .map((p) => {
          const color = p.mine ? '#3B82F6' : '#EF5B5F';
          return (
            <Marker
              key={p.id}
              coordinate={{ latitude: p.lat as number, longitude: p.lon as number }}
              onPress={(e) => {
                e.stopPropagation();
                onPost(p);
              }}
              tracksViewChanges={chosen === p.id}
            >
              <View style={chosen === p.id ? styles.hi : null}>
                <View
                  style={p.approximate ? [styles.approx, { borderColor: color, backgroundColor: `${color}38` }] : [styles.dot, { backgroundColor: color }]}
                />
              </View>
            </Marker>
          );
        })}
    </MapView>
  );
});

const styles = StyleSheet.create({
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#fff' },
  approx: { width: 22, height: 22, borderRadius: 11, borderWidth: 2 },
  hi: { padding: 4, borderRadius: 20, borderWidth: 3, borderColor: '#6F4FCF' },
});
