/** Map layers from the Flask app: boat launches and fishing spots (OpenStreetMap), depth contours (copilot/map_places.py, map_contours.py). */
import { request } from './client';

export type PlaceKind = 'launch' | 'access' | 'pier' | 'fishing';
export type Place = { lat: number; lon: number; kind: PlaceKind; name: string };
/** One contour line: its points as [lon, lat] and the depth in feet. */
export type Contour = { id: string; depth: number; lines: [number, number][][] };

/** The server caches places in 0.5° cells and contours in 0.1° cells; the app asks cell by cell, as the web app does. */
export const PLACE_CELL = 0.5;
export const CONTOUR_CELL = 0.1;
export const PLACES_ZOOM = 9;
export const CONTOURS_ZOOM = 11;
/** NOAA's chart tiles (public, no key). */
export const NOAA_CHART =
  'https://gis.charttools.noaa.gov/arcgis/rest/services/MarineChart_Services/NOAACharts/MapServer/WMTS/tile/1.0.0/MarineChart_Services_NOAACharts/default/GoogleMapsCompatible/{z}/{y}/{x}.png';

export type Bounds = { south: number; west: number; north: number; east: number };

/** The south-west corners of the cells that cover the bounds, at most `max` of them (zoomed far out asks for nothing). */
export function cellsIn(b: Bounds, size: number, max = 16): [number, number][] {
  const out: [number, number][] = [];
  const round = (n: number) => Math.round(n * 10) / 10;
  for (let s = Math.floor(b.south / size) * size; s < b.north; s += size)
    for (let w = Math.floor(b.west / size) * size; w < b.east; w += size) {
      out.push([round(s), round(w)]);
      if (out.length > max) return [];
    }
  return out;
}

/** Map zoom level from the width of the visible area in degrees of longitude. */
export const zoomOf = (longitudeDelta: number) => Math.log2(360 / Math.max(longitudeDelta, 1e-6));

type Geo = { type: string; coordinates: unknown };
type Feature = { geometry?: Geo; properties?: { depth?: number } };

/** GeoJSON lines → contours; anything that is not a line is left out. */
export function toContours(key: string, raw: { features?: Feature[] }): Contour[] {
  const out: Contour[] = [];
  (raw.features ?? []).forEach((f, i) => {
    const g = f.geometry;
    const depth = f.properties?.depth;
    if (!g || depth == null) return;
    const lines = g.type === 'LineString' ? [g.coordinates as [number, number][]] : g.type === 'MultiLineString' ? (g.coordinates as [number, number][][]) : [];
    if (lines.length) out.push({ id: `${key}:${i}`, depth, lines });
  });
  return out;
}

export const mapApi = {
  async places(south: number, west: number): Promise<Place[]> {
    const raw = await request<{ items?: Place[] }>(`/api/map/places?lat=${south}&lon=${west}`);
    return Array.isArray(raw.items) ? raw.items : [];
  },
  async contours(south: number, west: number): Promise<Contour[]> {
    return toContours(`${south},${west}`, await request(`/api/map/contours?lat=${south}&lon=${west}`));
  },
};
