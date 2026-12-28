import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { gl, onTokenRefused, streetStyle, type GLMap, type GLMarker } from '@/features/radar/mapbox-web';
import { mapboxToken } from '@/services/api/geo';
import { useTheme } from '@/theme';

export type PinMapHandle = { put: (lat: number, lon: number) => void };
type Props = { point: { lat: number; lon: number } | null; start: { lat: number; lon: number; delta: number }; onPick: (lat: number, lon: number) => void };

/** The zoom that shows about `delta` degrees across this small map. */
const zoomFor = (delta: number) => Math.min(16, Math.max(1, Math.log2(270 / delta)));

/** Where the fish was caught, in the browser: tap the map or drag the pin (Mapbox GL, as the radar). */
export const PinMap = forwardRef<PinMapHandle, Props>(function PinMap(props, ref) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const box = useRef<ViewInstance>(null);
  const map = useRef<GLMap | null>(null);
  const marker = useRef<GLMarker | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const pinColor = useRef(colors.accent);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useImperativeHandle(ref, () => ({
    put: (lat, lon) => map.current?.flyTo({ center: [lon, lat], zoom: zoomFor(0.02), duration: 400 }),
  }));

  useEffect(() => {
    let gone = false;
    const fail = () => !gone && setState('failed');
    void Promise.all([gl(), mapboxToken()])
      .then(([mapboxgl, key]) => {
        const el = box.current as unknown as HTMLElement | null;
        if (gone || !el) return;
        if (key) mapboxgl.accessToken = key;
        const { point, start } = latest.current;
        const m = new mapboxgl.Map({
          container: el,
          style: streetStyle(key),
          center: point ? [point.lon, point.lat] : [start.lon, start.lat],
          zoom: zoomFor(point ? 0.02 : start.delta),
          attributionControl: false,
          dragRotate: false,
        });
        m.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');
        onTokenRefused(m, fail);
        m.on('click', (e: { lngLat: { lat: number; lng: number } }) => latest.current.onPick(e.lngLat.lat, e.lngLat.lng));
        const pin = new mapboxgl.Marker({ color: pinColor.current, draggable: true });
        pin.on('dragend', () => {
          const at = pin.getLngLat();
          latest.current.onPick(at.lat, at.lng);
        });
        map.current = m;
        marker.current = pin;
        setState('ready');
      })
      .catch(fail);
    return () => {
      gone = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  const lat = props.point?.lat;
  const lon = props.point?.lon;
  useEffect(() => {
    const pin = marker.current;
    if (state !== 'ready' || !pin || !map.current) return;
    if (lat == null || lon == null) pin.remove();
    else pin.setLngLat([lon, lat]).addTo(map.current);
  }, [state, lat, lon]);

  // Mapbox makes its container position: relative, so the container fills a wrapper that has the size.
  return (
    <View style={[styles.map, { backgroundColor: colors.surfaceRaised }]}>
      {state === 'failed' ? (
        <View style={styles.note}>
          <AppText variant="small" tone="secondary">
            {lat != null && lon != null ? `${lat.toFixed(4)}, ${lon.toFixed(4)}` : t('map.webNote')}
          </AppText>
        </View>
      ) : (
        <View ref={box} style={styles.fill} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({ map: { height: 200 }, fill: { flex: 1 }, note: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
