import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View, type ViewInstance } from 'react-native';
import { mapboxToken } from '@/services/api/geo';
import { gl, onTokenRefused, styleOf, type GLMap } from '../map/mapbox-web';
import { MILES, ring } from './radar';
import type { RadarMapHandle, RadarMapProps } from './radar-types';

const STILL_MS = 1000;

/** The radar in the web preview, drawn as the web app's radar.js draws it (Mapbox GL layers). */
export const RadarMap = forwardRef<RadarMapHandle, RadarMapProps>(function RadarMap(props, ref) {
  const box = useRef<ViewInstance>(null);
  const map = useRef<GLMap | null>(null);
  const latest = useRef(props);
  latest.current = props;

  useImperativeHandle(ref, () => ({
    flyTo: (p, zoom) => map.current?.flyTo({ center: [p.lon, p.lat], zoom: Math.max(map.current.getZoom(), zoom), duration: 700 }),
  }));

  const draw = () => {
    const m = map.current;
    if (!m || !m.isStyleLoaded()) return;
    const { center, posts, chosen } = latest.current;
    const area = {
      type: 'FeatureCollection',
      features: [
        { type: 'Feature', geometry: { type: 'Polygon', coordinates: [ring(center)] }, properties: {} },
        { type: 'Feature', geometry: { type: 'Point', coordinates: [center.lon, center.lat] }, properties: {} },
      ],
    };
    const dots = {
      type: 'FeatureCollection',
      features: posts
        .filter((p) => p.lat != null)
        .map((p) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
          properties: { id: p.id, mine: !!p.mine, approx: !!p.approximate },
        })),
    };
    const area0 = m.getSource('fc-radar-area');
    if (area0) area0.setData(area);
    else m.addSource('fc-radar-area', { type: 'geojson', data: area });
    const dots0 = m.getSource('fc-radar');
    if (dots0) dots0.setData(dots);
    else m.addSource('fc-radar', { type: 'geojson', data: dots });
    const poly = ['==', ['geometry-type'], 'Polygon'];
    if (!m.getLayer('fc-radar-fill')) {
      m.addLayer({ id: 'fc-radar-fill', type: 'fill', source: 'fc-radar-area', filter: poly, paint: { 'fill-color': '#7a5bd0', 'fill-opacity': 0.09 } });
      m.addLayer({
        id: 'fc-radar-edge',
        type: 'line',
        source: 'fc-radar-area',
        filter: poly,
        paint: { 'line-color': '#5b3ea8', 'line-width': 1.6, 'line-dasharray': [3, 2] },
      });
      m.addLayer({
        id: 'fc-radar-mid',
        type: 'circle',
        source: 'fc-radar-area',
        filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-radius': 5, 'circle-color': '#4b2e83', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 },
      });
      m.addLayer({
        id: 'fc-radar-dots',
        type: 'circle',
        source: 'fc-radar',
        paint: {
          'circle-radius': ['case', ['get', 'approx'], 11, 7],
          'circle-color': ['case', ['get', 'mine'], '#3b82f6', '#ef5b5f'],
          'circle-opacity': ['case', ['get', 'approx'], 0.22, 1],
          'circle-stroke-color': ['case', ['get', 'approx'], ['case', ['get', 'mine'], '#3b82f6', '#ef5b5f'], '#ffffff'],
          'circle-stroke-width': 2,
        },
      });
      m.addLayer({
        id: 'fc-radar-hi',
        type: 'circle',
        source: 'fc-radar',
        filter: ['==', ['get', 'id'], ''],
        paint: { 'circle-radius': 15, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#6f4fcf', 'circle-stroke-width': 3 },
      });
    }
    m.setFilter('fc-radar-hi', ['==', ['get', 'id'], chosen ?? '']);
  };

  useEffect(() => {
    let gone = false;
    void Promise.all([gl(), mapboxToken()])
      .then(([mapboxgl, key]) => {
        const el = box.current as unknown as HTMLElement | null;
        if (gone || !el) return;
        if (key) mapboxgl.accessToken = key;
        const { center, bottom } = latest.current;
        const m = new mapboxgl.Map({
          container: el,
          style: styleOf('streets', key),
          center: [center.lon, center.lat],
          zoom: 8,
          attributionControl: false,
          dragRotate: false,
        });
        m.addControl(new mapboxgl.AttributionControl({ compact: true }), 'bottom-right');
        onTokenRefused(m, () => undefined);
        map.current = m;
        m.on('style.load', draw);
        // The circle on the screen, for the sweep (radar.js place())
        const place = () => {
          const c = latest.current.center;
          const mid = m.project([c.lon, c.lat]);
          const top = m.project([c.lon, c.lat + MILES / 69.17]);
          latest.current.onCircle({ x: mid.x, y: mid.y, r: Math.hypot(mid.x - top.x, mid.y - top.y) });
        };
        placeNow.current = place;
        m.on('move', place);
        m.on('load', place);
        const r = ring(center);
        const lons = r.map((x) => x[0]);
        const lats = r.map((x) => x[1]);
        m.fitBounds(
          [
            [Math.min(...lons), Math.min(...lats)],
            [Math.max(...lons), Math.max(...lats)],
          ],
          { padding: { top: 70, bottom: bottom + 10, left: 16, right: 16 }, duration: 0 },
        );
        m.on('click', 'fc-radar-dots', (e: { features?: { properties: { id: string } }[] }) => {
          const id = e.features?.[0]?.properties.id;
          const p = latest.current.posts.find((x) => x.id === id);
          if (p) latest.current.onPost(p);
        });
        m.on('mouseenter', 'fc-radar-dots', () => (m.getCanvas().style.cursor = 'pointer'));
        m.on('mouseleave', 'fc-radar-dots', () => (m.getCanvas().style.cursor = ''));
        let touched = false;
        let still: ReturnType<typeof setTimeout> | null = null;
        const hand = () => {
          touched = true;
          if (still) clearTimeout(still);
        };
        ['dragstart', 'wheel', 'touchstart', 'mousedown'].forEach((k) => m.on(k, hand));
        m.on('moveend', () => {
          if (!touched) return;
          touched = false;
          if (still) clearTimeout(still);
          still = setTimeout(() => {
            const c = m.getCenter();
            latest.current.onSettled({ lat: c.lat, lon: c.lng });
          }, STILL_MS);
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

  const placeNow = useRef<(() => void) | null>(null);
  useEffect(() => {
    draw();
    placeNow.current?.(); // a new scan's middle moves the circle without moving the map
  });
  useEffect(() => {
    map.current?.easeTo({ padding: { top: 60, bottom: props.bottom, left: 0, right: 0 }, duration: 280 });
  }, [props.bottom]);

  // The container fills a positioned wrapper: Mapbox's own position: relative undid absoluteFill (a 0 px tall map).
  return (
    <View style={StyleSheet.absoluteFill}>
      <View ref={box} style={styles.fill} />
    </View>
  );
});

const styles = StyleSheet.create({ fill: { flex: 1 } });
