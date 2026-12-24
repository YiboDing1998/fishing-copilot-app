import { serverUrl } from '@/services/api/client';

/**
 * A trial (owner 2026-12-24), not the app's map: the web app's own Mapbox map (map.js and its layers) in a web view.
 * The page is written here and loads the scripts from the server, so the server needs no change. It says when the map
 * is up, how smoothly it draws, and whether the sign-in came along, because that is what the trial has to answer.
 */
const STYLES = ['style.css', 'shell.css'];
const SCRIPTS = [
  'icons.js',
  'overlay.js',
  'i18n.js',
  'map.js',
  'map_layer_pics.js',
  'map_layers.js',
  'map_more.js',
  'map_timeline.js',
  'map_wind.js',
  'map_rain.js',
  'map_card.js',
];

export type TrialMessage =
  | { kind: 'ready'; seconds: number }
  | { kind: 'fps'; fps: number }
  | { kind: 'signin'; ok: boolean }
  | { kind: 'failed'; reason: string }
  | { kind: 'plan' | 'post'; id: string };

/** Runs in the page once every script is loaded: opens the web app's Map tab and reports to the app. */
const BOOT = `
const tell = m => window.ReactNativeWebView.postMessage(JSON.stringify(m));
const api = async path => {
  const r = await fetch(path, { credentials: 'same-origin' });
  if (path === '/api/watches') tell({ kind: 'signin', ok: r.status !== 401 });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
window.FishingPosts = { open: (_, id) => tell({ kind: 'post', id: String(id) }) };
window.addEventListener('load', () => {
  if (!window.FishingMap) return tell({ kind: 'failed', reason: 'scripts' });
  FishingMap.page(document.getElementById('map-body'), api, { open: id => tell({ kind: 'plan', id: String(id) }) }).then(() => {
    const up = () => tell({ kind: 'ready', seconds: performance.now() / 1000 });
    fcLastMap.loaded() ? up() : fcLastMap.once('idle', up);
  }, e => tell({ kind: 'failed', reason: String(e && e.message || e) }));
  let frames = 0, since = performance.now();
  const count = now => {
    frames++;
    if (now - since >= 1000) { tell({ kind: 'fps', fps: Math.round(frames * 1000 / (now - since)) }); frames = 0; since = now; }
    requestAnimationFrame(count);
  };
  requestAnimationFrame(count);
});
`;

export function trialPage(language: 'en' | 'zh'): string {
  const at = (file: string) => serverUrl(`/static/${file}`);
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
${STYLES.map((f) => `<link rel="stylesheet" href="${at(f)}">`).join('\n')}
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0b1314}
.map-view,.map-view .map-full{height:100%!important}
.map-view .mapboxgl-ctrl-bottom-right{margin-bottom:12px}</style>
<script>localStorage.setItem('fc-lang','${language}')</script></head>
<body><section class="view map-view"><div id="map-body" class="map-full"></div></section>
${SCRIPTS.map((f) => `<script src="${at(f)}"></script>`).join('\n')}
<script>${BOOT}</script></body></html>`;
}
