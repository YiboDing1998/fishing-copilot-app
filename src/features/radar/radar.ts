/** The catch radar's geometry (the web app's radar.js): its 50-mile circle and distances in miles. */
export const MILES = 50;
export const SEATTLE = { lat: 47.6062, lon: -122.3321 };
export type At = { lat: number; lon: number };

export function miles(a: At, b: At): number {
  const r = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(x));
}

/** The circle as a polygon of 72 points, [lon, lat]. */
export function ring(c: At): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * 2 * Math.PI;
    pts.push([c.lon + (MILES / (69.17 * Math.cos((c.lat * Math.PI) / 180))) * Math.sin(a), c.lat + (MILES / 69.17) * Math.cos(a)]);
  }
  return pts;
}
