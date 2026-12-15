/* Mapbox GL JS for the web preview (the web app's map.js), loaded from the server's own copy (/static/vendor/mapbox-gl):
   no extra package. Shared by the Map tab (MapCanvas.web.tsx) and the catch radar (RadarMap.web.tsx). */
import { serverUrl } from '@/services/api/client';
import type { BaseMap } from './map-types';

export type GL = {
  accessToken: string;
  Map: new (o: Record<string, unknown>) => GLMap;
  AttributionControl: new (o: Record<string, unknown>) => unknown;
  NavigationControl: new (o: Record<string, unknown>) => unknown;
  GeolocateControl: new (o: Record<string, unknown>) => unknown;
};
export type GLMap = {
  on: (e: string, a: unknown, b?: unknown) => void;
  once: (e: string, f: () => void) => void;
  addControl: (c: unknown, p: string) => void;
  addSource: (id: string, s: Record<string, unknown>) => void;
  getSource: (id: string) => { setData: (d: unknown) => void } | undefined;
  addLayer: (l: Record<string, unknown>) => void;
  getLayer: (id: string) => unknown;
  setLayoutProperty: (id: string, k: string, v: unknown) => void;
  setStyle: (s: unknown, o?: unknown) => void;
  isStyleLoaded: () => boolean;
  getBounds: () => { getSouth: () => number; getNorth: () => number; getWest: () => number; getEast: () => number };
  getCenter: () => { lat: number; lng: number };
  flyTo: (o: Record<string, unknown>) => void;
  resize: () => void;
  remove: () => void;
  getCanvas: () => { style: { cursor: string } };
  fitBounds: (b: [[number, number], [number, number]], o?: Record<string, unknown>) => void;
  easeTo: (o: Record<string, unknown>) => void;
  setFilter: (id: string, f: unknown) => void;
  getZoom: () => number;
  project: (p: [number, number]) => { x: number; y: number };
};

let loading: Promise<GL> | null = null;
/** Mapbox GL JS from the server, once per page. */
export function gl(): Promise<GL> {
  const w = globalThis as unknown as { mapboxgl?: GL; document: Document };
  if (w.mapboxgl) return Promise.resolve(w.mapboxgl);
  loading ??= new Promise((resolve, reject) => {
    const css = w.document.createElement('link');
    css.rel = 'stylesheet';
    css.href = serverUrl('/static/vendor/mapbox-gl/mapbox-gl.css') ?? '';
    w.document.head.append(css);
    // The web app's look for the map's own controls (shell.css): dark rounded group, light icons, small attribution
    const look = w.document.createElement('style');
    look.textContent =
      '.mapboxgl-ctrl-attrib{font-size:9.5px}.mapboxgl-ctrl-group{background:rgba(16,28,27,.9)!important;border-radius:12px!important}' +
      '.mapboxgl-ctrl-group button .mapboxgl-ctrl-icon{filter:invert(1)}.fc-map-tab .mapboxgl-ctrl-bottom-right{margin-bottom:76px}';
    w.document.head.append(look);
    const js = w.document.createElement('script');
    js.src = serverUrl('/static/vendor/mapbox-gl/mapbox-gl.js') ?? '';
    js.onload = () => (w.mapboxgl ? resolve(w.mapboxgl) : reject(new Error('no map')));
    js.onerror = () => {
      loading = null;
      reject(new Error('no map'));
    };
    w.document.head.append(js);
  });
  return loading;
}

/** Mapbox GL JS draws nothing at all without a token it accepts (not even the Esri tiles): `then` runs when that happens. */
export function onTokenRefused(m: GLMap, then: () => void) {
  // The listener also keeps Mapbox from printing tile errors with console.error (a full-screen error in development).
  m.on('error', (e: { error?: { message?: string } }) => {
    if (/access token/i.test(e.error?.message ?? '')) then();
  });
}

// [Mapbox style, Standard settings, the Esri tiles used when the server has no Mapbox token] (map.js BASES)
export const BASE: Record<BaseMap, [string, Record<string, unknown> | null, string]> = {
  streets: ['streets-v12', null, 'World_Street_Map'],
  satellite: ['standard-satellite', { lightPreset: 'day' }, 'World_Imagery'],
  night: ['standard', { lightPreset: 'night' }, 'Canvas/World_Dark_Gray_Base'],
};
export function styleOf(base: BaseMap, key: string) {
  const [st, , esri] = BASE[base];
  if (key) return `mapbox://styles/mapbox/${st}`;
  return {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      esri: { type: 'raster', tileSize: 256, maxzoom: 16, tiles: [`https://server.arcgisonline.com/ArcGIS/rest/services/${esri}/MapServer/tile/{z}/{y}/{x}`] },
    },
    layers: [{ id: 'esri', type: 'raster', source: 'esri' }],
  };
}
