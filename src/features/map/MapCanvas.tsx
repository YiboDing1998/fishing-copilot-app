import React, { forwardRef, memo, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline, UrlTile } from 'react-native-maps';
import { Star } from 'lucide-react-native';
import { NOAA_CHART } from '@/services/api/map';
import type { Post } from '@/services/api/posts';
import { PIN, type CanvasHandle, type CanvasProps } from './map-types';

/**
 * The native map (Apple Maps on iOS, Google Maps on Android) with the app's layers on it. Memoized: the screen
 * re-renders on every pan (zoom), pick and panel change, and re-diffing hundreds of pins each time made the map lag.
 */
export const MapCanvas = memo(
  forwardRef<CanvasHandle, CanvasProps>(function MapCanvas({ initial, base, layers, places, contours, spots, posts, mine, onRegion, onPick }, ref) {
    const map = useRef<MapView>(null);
    useImperativeHandle(ref, () => ({
      goTo: (lat, lon, delta = 0.3) => map.current?.animateToRegion({ latitude: lat, longitude: lon, latitudeDelta: delta, longitudeDelta: delta }, 600),
    }));
    const night = base === 'night';
    const catchPin = (p: Post, color: string) =>
      p.lat != null && p.lon != null ? (
        <Marker
          key={`${color}-${p.id}`}
          coordinate={{ latitude: p.lat, longitude: p.lon }}
          onPress={(e) => {
            e.stopPropagation();
            onPick({ kind: 'post', post: p });
          }}
          tracksViewChanges={false}
        >
          <View style={[styles.catch, { backgroundColor: color }]} />
        </Marker>
      ) : null;
    return (
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={initial}
        mapType={base === 'satellite' ? 'hybrid' : 'standard'}
        userInterfaceStyle={night ? 'dark' : 'light'}
        onRegionChangeComplete={onRegion}
        onPress={() => onPick(null)}
        showsUserLocation
        showsMyLocationButton={false}
        toolbarEnabled={false}
      >
        {layers.chart ? <UrlTile urlTemplate={NOAA_CHART} maximumZ={18} zIndex={1} opacity={0.9} /> : null}
        {layers.contours
          ? contours.flatMap((c) =>
              c.lines.map((line, i) => (
                <Polyline
                  key={`${c.id}-${i}`}
                  coordinates={line.map(([lon, lat]) => ({ latitude: lat, longitude: lon }))}
                  strokeColor={night || base === 'satellite' ? PIN.contourNight : PIN.contour}
                  strokeWidth={1}
                  zIndex={2}
                />
              )),
            )
          : null}
        {places.map((p, i) => {
          const launch = p.kind === 'launch' || p.kind === 'access';
          if (launch ? !layers.launches : !layers.spots) return null;
          return (
            <Marker
              key={`${p.lat},${p.lon},${i}`}
              coordinate={{ latitude: p.lat, longitude: p.lon }}
              onPress={(e) => {
                e.stopPropagation();
                onPick({ kind: 'place', place: p });
              }}
              tracksViewChanges={false}
            >
              <View style={[styles.place, { backgroundColor: launch ? PIN.launch : PIN.spot }]} />
            </Marker>
          );
        })}
        {layers.catches ? posts.map((p) => catchPin(p, PIN.catch)) : null}
        {layers.mycatches ? mine.map((p) => catchPin(p, PIN.mycatch)) : null}
        {layers.mine
          ? spots.map((s) => (
              <Marker
                key={`spot-${s.id}`}
                coordinate={{ latitude: s.lat, longitude: s.lon }}
                onPress={(e) => {
                  e.stopPropagation();
                  onPick({ kind: 'spot', spot: s });
                }}
                tracksViewChanges={false}
              >
                <View style={styles.star}>
                  <Star size={16} color="#3A2A00" fill={PIN.mine} />
                </View>
              </Marker>
            ))
          : null}
      </MapView>
    );
  }),
);

const styles = StyleSheet.create({
  place: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#fff' },
  catch: { width: 16, height: 16, borderRadius: 8, borderWidth: 2.5, borderColor: '#fff' },
  star: { backgroundColor: PIN.mine, borderRadius: 14, padding: 4, borderWidth: 2, borderColor: '#fff' },
});
