import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/ui/app-text';
import { mapboxToken } from '@/services/api/geo';
import { NOAA_CHART } from '@/services/api/map';
import type { Post } from '@/services/api/posts';
import { BASE, gl, onTokenRefused, styleOf, type GLMap } from './mapbox-web';
import { PIN, type BaseMap, type CanvasHandle, type CanvasProps, type Pick, type Region } from './map-types';

/* The web preview's map: the same Mapbox GL JS and base maps as the web app (map.js), loaded from the server's own
   copy (/static/vendor/mapbox-gl), so there is no extra package. The phone app draws react-native-maps (MapCanvas.tsx). */

const points = (items: { lat?: number | null; lon?: number | null; i: number }[]) => ({
  type: 'FeatureCollection',
  features: items
    .filter((p) => p.lat != null && p.lon != null)
    .map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { i: p.i } })),
});

export const MapCanvas = forwardRef<CanvasHandle, CanvasProps>(function MapCanvas(props, ref) {
  const box = useRef<ViewInstance>(null);
  const map = useRef<GLMap | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const baseNow = useRef<BaseMap>(props.base);
  const { t } = useTranslation();
  const [refused, setRefused] = useState(false);

  useImperativeHandle(ref, () => ({
    goTo: (lat, lon, delta = 0.3) => map.current?.flyTo({ center: [lon, lat], zoom: Math.log2(360 / Math.max(delta, 1e-6)), duration: 600 }),
  }));

  // Every overlay as a GeoJSON source and layer; put back after a change of base map (a new style drops them).
  const draw = () => {
    const m = map.current;
    if (!m || !m.isStyleLoaded()) return;
    const p = latest.current;
    const night = p.base !== 'streets';
    const set = (id: string, data: unknown, layer: Record<string, unknown>, on: boolean) => {
      const src = m.getSource(id);
      if (src) src.setData(data);
      else {
        m.addSource(id, { type: 'geojson', data });
        m.addLayer({ id, source: id, ...layer });
      }
      m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    };
    if (!m.getLayer('fc-chart')) {
      m.addSource('fc-chart', { type: 'raster', tiles: [NOAA_CHART], tileSize: 256, maxzoom: 18 });
      m.addLayer({ id: 'fc-chart', type: 'raster', source: 'fc-chart', paint: { 'raster-opacity': 0.9 } });
    }
    m.setLayoutProperty('fc-chart', 'visibility', p.layers.chart ? 'visible' : 'none');
    set(
      'fc-contours',
      {
        type: 'FeatureCollection',
        features: p.contours.flatMap((c) => c.lines.map((line) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: line }, properties: {} }))),
      },
      { type: 'line', paint: { 'line-color': night ? PIN.contourNight : PIN.contour, 'line-width': 1 } },
      p.layers.contours,
    );
    const circle = (color: string, r: number) => ({
      type: 'circle',
      paint: { 'circle-color': color, 'circle-radius': r, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 },
    });
    set(
      'fc-launches',
      points(p.places.map((x, i) => ({ ...x, i })).filter((x) => x.kind === 'launch' || x.kind === 'access')),
      circle(PIN.launch, 6),
      p.layers.launches,
    );
    set(
      'fc-spots',
      points(p.places.map((x, i) => ({ ...x, i })).filter((x) => x.kind !== 'launch' && x.kind !== 'access')),
      circle(PIN.spot, 6),
      p.layers.spots,
    );
    set('fc-catches', points(p.posts.map((x, i) => ({ lat: x.lat, lon: x.lon, i }))), circle(PIN.catch, 8), p.layers.catches);
    set('fc-mycatches', points(p.mine.map((x, i) => ({ lat: x.lat, lon: x.lon, i }))), circle(PIN.mycatch, 8), p.layers.mycatches);
    set('fc-mine', points(p.spots.map((x, i) => ({ ...x, i }))), circle(PIN.mine, 10), p.layers.mine);
  };

  useEffect(() => {
    let gone = false;
    void Promise.all([gl(), mapboxToken()])
      .then(([mapboxgl, key]) => {
        const el = box.current as unknown as HTMLElement | null;
        if (gone || !el) return;
        el.classList.add('fc-map-tab');
        if (key) mapboxgl.accessToken = key;
        const p = latest.current;
        const m = new mapboxgl.Map({
          container: el,
          style: styleOf(p.base, key),
          center: [p.initial.longitude, p.initial.latitude],
          zoom: Math.log2(360 / p.initial.longitudeDelta),
          attributionControl: false,
          dragRotate: false,
          pitchWithRotate: false,
        });
        m.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');
        // As in the web app (map_layers.js): find me and zoom, bottom right
        m.addControl(new mapboxgl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, showUserHeading: true }), 'bottom-right');
        m.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'bottom-right');
        onTokenRefused(m, () => setRefused(true));
        map.current = m;
        (m as unknown as { fcKey: string }).fcKey = key;
        const region = (): Region => {
          const b = m.getBounds();
          const c = m.getCenter();
          return { latitude: c.lat, longitude: c.lng, latitudeDelta: b.getNorth() - b.getSouth(), longitudeDelta: b.getEast() - b.getWest() };
        };
        m.on('style.load', () => {
          const settings = BASE[baseNow.current][1];
          if (key && settings) {
            const cfg = m as unknown as { setConfigProperty?: (a: string, k: string, v: unknown) => void };
            Object.entries({ showPointOfInterestLabels: false, showTransitLabels: false, show3dObjects: false, ...settings }).forEach(([k, v]) => {
              try {
                cfg.setConfigProperty?.('basemap', k, v);
              } catch {
                // an older style has no settings
              }
            });
          }
          draw();
        });
        m.on('moveend', () => latest.current.onRegion(region()));
        m.once('load', () => latest.current.onRegion(region()));
        const layers: [string, (i: number) => Pick][] = [
          ['fc-catches', (i) => ({ kind: 'post', post: latest.current.posts[i] as Post })],
          ['fc-mycatches', (i) => ({ kind: 'post', post: latest.current.mine[i] as Post })],
          ['fc-mine', (i) => ({ kind: 'spot', spot: latest.current.spots[i] })],
          ['fc-launches', (i) => ({ kind: 'place', place: latest.current.places[i] })],
          ['fc-spots', (i) => ({ kind: 'place', place: latest.current.places[i] })],
        ];
        let hit = false;
        layers.forEach(([id, make]) => {
          m.on('click', id, (e: { features?: { properties: { i: number } }[] }) => {
            const f = e.features?.[0];
            if (!f) return;
            hit = true;
            latest.current.onPick(make(f.properties.i));
          });
          m.on('mouseenter', id, () => (m.getCanvas().style.cursor = 'pointer'));
          m.on('mouseleave', id, () => (m.getCanvas().style.cursor = ''));
        });
        m.on('click', () => {
          if (!hit) latest.current.onPick(null);
          hit = false;
        });
        setTimeout(() => m.resize(), 60);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // A new base map reloads the style (its style.load puts the overlays back); anything else redraws the overlays.
  useEffect(() => {
    const m = map.current;
    if (m && props.base !== baseNow.current) {
      baseNow.current = props.base;
      m.setStyle(styleOf(props.base, (m as unknown as { fcKey: string }).fcKey), { diff: false });
    } else draw();
  });

  return (
    <>
      {/* Mapbox gives its container position: relative (mapbox-gl.css), which undid absoluteFill and left the map 0 px
          tall: the container fills a positioned wrapper instead. */}
      <View style={StyleSheet.absoluteFill}>
        <View ref={box} style={styles.fill} />
      </View>
      {refused ? (
        <View style={styles.refused}>
          <AppText tone="secondary" style={styles.center}>
            {t('map.noToken')}
          </AppText>
        </View>
      ) : null}
    </>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  refused: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 32 },
  center: { textAlign: 'center', lineHeight: 22 },
});
