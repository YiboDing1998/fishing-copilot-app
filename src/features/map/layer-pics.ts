/* The Layers panel's pictures, as in the web app (map_layer_pics.js, owner 12/10): each a small piece of map with the
   pins the map draws, so the picture doubles as the legend. SVG text for SvgXml. */
import type { LayerKey } from './map-types';

const LAND = '#e8ece1';
const WATER = '#a8d2ea';
const DEEP = '#6faed6';
const ROAD = '#ffffff';

const pin = (x: number, y: number, r: number, fill: string, glyph = '') =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#fff" stroke-width="2"/>${glyph}`;
const fish = (x: number, y: number, s: number) =>
  `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff"><ellipse cx="1.5" cy="0" rx="5" ry="3"/><path d="M-3 0 -7 -3.2V3.2Z"/></g>`;
const boat = (x: number, y: number) =>
  `<g transform="translate(${x} ${y})" fill="#fff"><path d="M-5.5 2.5h11l-2 3h-7Z"/><path d="M0 -6v7.5h4.5Z"/><path d="M-.8 -6h1.6v7.5h-1.6Z"/></g>`;
function star(x: number, y: number, r: number) {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const k = i % 2 ? r * 0.45 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    d += `${i ? 'L' : 'M'}${(x + k * Math.cos(a)).toFixed(2)} ${(y + k * Math.sin(a)).toFixed(2)}`;
  }
  return `<path d="${d}Z" fill="#fff"/>`;
}

const SCENES: Record<LayerKey, string> = {
  contours: `<rect width="48" height="48" fill="${LAND}"/>
    <path d="M-2 10C10 4 30 2 44 8S52 30 46 42 20 52 6 46-8 22-2 10Z" fill="${WATER}"/>
    <path d="M6 16C14 10 30 9 38 14S44 30 38 37 18 42 11 36 1 24 6 16Z" fill="#8cc2e2" stroke="#2f6f9e" stroke-width="1.2"/>
    <path d="M13 20C19 15 29 15 33 19S36 29 31 33 19 35 15 31 9 25 13 20Z" fill="${DEEP}" stroke="#2a5f8a" stroke-width="1.2"/>
    <path d="M19 23C22 20 27 20 28.5 23S28 28.5 25 29.5 19 29 18 27 17.5 24.5 19 23Z" fill="#4a8cc0" stroke="#24557d" stroke-width="1.2"/>`,
  launches: `<rect width="48" height="48" fill="${WATER}"/>
    <path d="M0 0H48V14C38 18 30 16 22 22S8 30 0 30Z" fill="${LAND}"/>
    <path d="M-2 9C10 9 18 6 30 2" stroke="${ROAD}" stroke-width="3" fill="none"/>
    <path d="M14 21 22 17 30 33 22 37Z" fill="#c9c2b4"/>
    ${pin(32, 31, 9.5, '#1d4f73', boat(32, 31))}`,
  spots: `<rect width="48" height="48" fill="${WATER}"/>
    <path d="M0 0H48V10C36 13 26 9 14 12S0 14 0 14Z" fill="${LAND}"/>
    <rect x="9" y="9" width="6" height="22" rx="1" fill="#b48a5a"/><path d="M9 14h6M9 19h6M9 24h6" stroke="#8d6a43" stroke-width="1"/>
    ${pin(30, 28, 10, '#d9822b', fish(30.5, 28, 1))}`,
  chart: `<rect width="48" height="48" fill="#f4f8f9"/>
    <path d="M0 0H30C26 6 18 8 12 14S4 22 0 24Z" fill="#f2e3a7"/>
    <path d="M0 24C4 22 8 18 12 14S26 6 30 0H40C34 10 22 14 16 22S6 34 0 36Z" fill="#a6d4ec"/>
    <path d="M6 44C16 34 28 24 46 16" stroke="#b5468e" stroke-width="1.4" stroke-dasharray="3 2.5" fill="none"/>
    <path d="M33 26 37 18 41 26Z" fill="#d93a3a" stroke="#fff" stroke-width="1"/>
    <rect x="18" y="31" width="6.5" height="7" rx="1" fill="#2f9a4c" stroke="#fff" stroke-width="1"/>
    <text x="38" y="40" font-size="7" font-family="sans-serif" fill="#55616b">12</text>
    <text x="8" y="31" font-size="6" font-family="sans-serif" fill="#55616b">4</text>`,
  mine: `<rect width="48" height="48" fill="${LAND}"/>
    <path d="M20 48C22 38 30 34 38 30S48 24 48 22V48Z" fill="${WATER}"/>
    <path d="M-2 30C12 26 18 16 30 12S44 6 50 6" stroke="${ROAD}" stroke-width="3.5" fill="none"/>
    ${pin(24, 23, 11, '#e8a317', star(24, 23.5, 6.6))}`,
  mycatches: `<rect width="48" height="48" fill="${WATER}"/>
    <path d="M0 34C10 30 18 38 30 36S44 40 48 38V48H0Z" fill="${LAND}"/>
    ${pin(15, 16, 5.5, '#3b82f6')}${pin(31, 24, 7.5, '#3b82f6', fish(31.3, 24, 0.68))}${pin(18, 30, 4.5, '#3b82f6')}`,
  catches: `<rect width="48" height="48" fill="${LAND}"/>
    <path d="M0 0H26C22 10 28 18 24 28S8 34 0 40Z" fill="${WATER}"/>
    <path d="M30 -2C32 14 40 26 50 30" stroke="${ROAD}" stroke-width="3" fill="none"/>
    ${pin(12, 14, 5, '#ef5b5f')}${pin(20, 24, 4.5, '#ef5b5f')}${pin(33, 33, 8, '#ef5b5f', fish(33.3, 33, 0.72))}${pin(14, 34, 4.5, '#ef5b5f')}`,
};

/** The picture of a layer, rounded with a faint rim (clipped by its container's corner radius). */
export function layerPic(key: LayerKey): string {
  return `<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">${SCENES[key]}<rect x=".5" y=".5" width="47" height="47" rx="11.5" fill="none" stroke="rgba(255,255,255,.18)"/></svg>`;
}
