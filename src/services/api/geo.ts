/** Names around a map pin for Log Catch: the water near it and its county and state (the web app's map.js place/waters). */
import * as Location from 'expo-location';
import { request } from './client';

const WATER =
  /lake|river|creek|bay|sound|reservoir|pond|canal|slough|inlet|harbor|harbour|lagoon|ocean|sea|channel|strait|fork|stream|marina|pier|jetty|beach/i;

let token: Promise<string> | null = null;
/** The server's Mapbox token (public, read-only); '' when it has none. Asked once per app run. */
function mapboxToken(): Promise<string> {
  token ??= request<{ token?: string }>('/api/config/map').then(
    (r) => r.token ?? '',
    () => {
      token = null;
      return '';
    },
  );
  return token;
}

/** County and state from the phone's own reverse geocoder; null when it could not be asked (offline, not allowed). */
export async function placeOf(lat: number, lon: number): Promise<{ county: string; state: string } | null> {
  try {
    const [hit] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lon });
    return { county: (hit?.subregion ?? '').replace(/ County$/, ''), state: hit?.region ?? '' };
  } catch {
    return null;
  }
}

type Feature = { properties?: { name?: string; name_en?: string; class?: string; tilequery?: { layer?: string; distance?: number } } };

/**
 * Waters within 5 km of a point, closest first: Mapbox rivers and lake / bay labels, else Esri's reverse geocoder when
 * it lands on a water feature. A failed lookup gives no names; the angler types the water.
 */
export async function watersNear(lat: number, lon: number): Promise<string[]> {
  const names: { name: string; far: number }[] = [];
  const add = (raw: string | undefined, far: number) => {
    const name = (raw ?? '').trim();
    if (name && !names.some((n) => n.name.toLowerCase() === name.toLowerCase())) names.push({ name, far });
  };
  const key = await mapboxToken();
  if (key) {
    try {
      const r = await fetch(
        `https://api.mapbox.com/v4/mapbox.mapbox-streets-v8/tilequery/${lon},${lat}.json?radius=5000&limit=50&dedupe=true&layers=waterway,natural_label&access_token=${key}`,
      );
      for (const f of ((await r.json()) as { features?: Feature[] }).features ?? []) {
        const p = f.properties ?? {};
        const q = p.tilequery ?? {};
        const wet =
          q.layer === 'waterway'
            ? ['river', 'canal', 'stream'].includes(p.class ?? '')
            : ['water', 'sea', 'ocean', 'bay', 'wetland'].includes(p.class ?? '') || WATER.test(p.name ?? '');
        // A label point sits in the middle of a lake: count it as nearer than it is.
        if (wet) add(p.name_en || p.name, (q.distance ?? 0) * (q.layer === 'natural_label' ? 0.4 : 1));
      }
    } catch {
      // No names from Mapbox: Esri below.
    }
  }
  if (!names.length) {
    try {
      const r = await fetch(
        `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${lon},${lat}&featureTypes=POI&outFields=PlaceName,Type&f=json`,
      );
      const a = ((await r.json()) as { address?: { PlaceName?: string; Type?: string } }).address;
      if (a?.PlaceName && WATER.test(`${a.PlaceName} ${a.Type ?? ''}`)) add(a.PlaceName, 0);
    } catch {
      // Nothing found: the angler types it.
    }
  }
  return names
    .sort((a, b) => a.far - b.far)
    .slice(0, 3)
    .map((n) => n.name);
}
