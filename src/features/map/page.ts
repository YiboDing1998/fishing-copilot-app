import { COMMUNITY_OPEN } from '@/features/community/open';
import i18n from '@/i18n';
import { serverUrl } from '@/services/api/client';
import { Skin } from '@/theme/skin';

/**
 * The Map tab is the web app's own Mapbox map (map.js and its layers) in a web view (owner 2026-12-24). The page is
 * written here and loads the scripts from the server, so the server needs no change and both maps stay the same.
 *
 * The web view has no session: on iOS react-native-webview never copies the app's cookies for a page given as HTML. So
 * the app does for the page what needs the session or the phone (MapScreen answers each message):
 *   ask    a read from the server, or a photo as a data: address
 *   where  the phone's position; `ask` false never shows the permission question; `noted`: the page's own note about
 *          location is up
 *   layers the base map and layers chosen, kept in the phone's preferences
 * The followed spots and catches come from the app's own queries through fcLists, again whenever they change.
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

export type PageMessage =
  | { kind: 'up' }
  | { kind: 'made' }
  | { kind: 'used' }
  | { kind: 'failed'; reason: string }
  | { kind: 'ask'; id: number; path: string }
  | { kind: 'where'; id: number; ask: boolean; noted: boolean }
  | { kind: 'layers'; value: string }
  | { kind: 'plan' | 'post'; id: string };

/** Before the web app's scripts: what they would ask the browser for goes to the app. */
const BRIDGE = `
const tell = m => window.ReactNativeWebView.postMessage(JSON.stringify(m));
let made = false;
const failed = reason => { if (!made) tell({ kind: 'failed', reason: String(reason) }); };
window.addEventListener('error', e => e.message && failed(e.message));

const waiting = [];
const wait = done => waiting.push(done) - 1;
const ask = path => new Promise(done => tell({ kind: 'ask', id: wait(done), path }));
window.fcAnswer = (id, answer) => waiting[id](answer);

const webFetch = window.fetch.bind(window);
window.fetch = (what, options) => typeof what === 'string' && what.startsWith('/api/')
  ? ask(what).then(a => new Response(JSON.stringify(a.data), { status: a.status, headers: { 'Content-Type': 'application/json' } }))
  : webFetch(what, options);
const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
Object.defineProperty(HTMLImageElement.prototype, 'src', {
  ...src,
  set(url) {
    if (String(url).startsWith('/api/')) ask(url).then(a => a.data && src.set.call(this, a.data));
    else src.set.call(this, url);
  },
});
const put = Storage.prototype.setItem;
Storage.prototype.setItem = function (key, value) {
  put.call(this, key, value);
  if (key === 'fc-map-layers') tell({ kind: 'layers', value });
};

// The blue dot where the phone is, from the first position on; the find-me button's own dot replaces it.
let dot = null, at = null;
const drawDot = () => {
  if (dot) dot.remove();
  dot = null;
  if (!at || !window.fcLastMap || document.querySelector('.mapboxgl-user-location-dot')) return;
  const el = document.createElement('div');
  el.className = 'mapboxgl-user-location-dot';
  dot = new mapboxgl.Marker({ element: el }).setLngLat(at).addTo(fcLastMap);
};
Object.defineProperty(navigator, 'geolocation', { value: {
  getCurrentPosition(ok, bad, options) {
    const o = options || {};
    let open = true;
    const end = (call, value) => { if (open) { open = false; call && call(value); } };
    setTimeout(() => end(bad, { code: 3, message: 'timeout' }), o.timeout || 15000);
    // map.js asks for a precise position only after a tap: only then may the permission question show
    tell({ kind: 'where', ask: !!o.enableHighAccuracy, noted: !!document.querySelector('.map-locnote'), id: wait(p => {
      if (p.code) return end(bad, { code: p.code, message: 'location', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
      at = [p.coords.longitude, p.coords.latitude];
      end(ok, p);
      setTimeout(drawDot, 0);
    }) });
  },
} });
Object.defineProperty(navigator, 'permissions', { value: undefined });  // Mapbox's find-me button would ask it
`;

/** After them: opens the web app's Map tab with the app's lists. */
const boot = () => `
// The arrays map.js keeps: changed in place, so a pin always opens the item it stands for. filter gives the array
// itself back, because map.js would copy it (the app has already left out what does not belong).
const live = () => { const a = []; a.filter = () => a; return a; };
const lists = { 'fc-mine': live(), 'fc-mycatches': live(), 'fc-catches': live() };
const pins = id => ({ type: 'FeatureCollection', features: lists[id].map((x, i) => {
  const p = x.point || [x.lat, x.lon];
  return p[0] == null ? null : { type: 'Feature', geometry: { type: 'Point', coordinates: [p[1], p[0]] }, properties: { i } };
}).filter(Boolean) });
let theMap;  // map.js puts its map here as soon as it is made, before any layer
Object.defineProperty(window, 'fcLastMap', {
  get: () => theMap,
  set: map => {
    theMap = map;
    map.on('error', e => failed(e.error && e.error.message || 'map'));
    // A layer turned on later, or put back after a change of base map, starts from today's list
    const add = map.addSource;
    map.addSource = (id, spec) => add.call(map, id, lists[id] ? { ...spec, data: pins(id) } : spec);
  },
});
let opened = false;
window.fcLists = (watches, mine, catches) => {
  [['fc-mine', watches], ['fc-mycatches', mine], ['fc-catches', catches]].forEach(([id, items]) => {
    lists[id].splice(0, Infinity, ...items);
    const source = theMap && theMap.getSource(id);
    if (source) source.setData(pins(id));
  });
  if (opened) return;
  opened = true;
  const api = async path => path === '/api/watches' ? { watches: lists['fc-mine'] }
    : { items: lists[path === '/api/posts/mine' ? 'fc-mycatches' : 'fc-catches'] };
  FishingMap.page(document.getElementById('map-body'), api, { open: id => tell({ kind: 'plan', id: String(id) }) })
    .then(() => { made = true; drawDot(); tell({ kind: 'made' }); }, e => failed(e && e.message || e));
};
window.fcFocus = post => {  // the map opened for this post: not the moment to ask for location
  document.querySelectorAll('.map-locnote').forEach(note => note.remove());
  FishingMap.focus(post);
};
window.fcShown = () => navigator.geolocation.getCurrentPosition();
window.FishingPosts = { open: (_, id) => tell({ kind: 'post', id: String(id) }) };
location.hash = '#/map';  // where FishingMap.focus expects to be
// A search that landed or a pin tapped shows a card: the map was used, not only opened.
window.addEventListener('load', () => ['show', 'post'].forEach(name => {
  const card = window.FishingMapCard, real = card && card[name];
  if (real) card[name] = (...args) => { tell({ kind: 'used' }); return real.apply(card, args); };
}));
// Others' catches while the community is closed: the layer has no pins and its name says so.
const later = ${JSON.stringify(COMMUNITY_OPEN ? '' : i18n.t('soon.short'))};
window.addEventListener('load', () => {
  const L = window.FishingMapLayers;
  if (!later || !L) return;
  const real = L.catchesLayer;
  L.catchesLayer = (posts, pick, mine) => {
    const made = real(posts, pick, mine);
    if (!mine) made[1] += ' · ' + later;
    return made;
  };
  // Its tile cannot be chosen (the panel is written again each time it opens)
  document.addEventListener('click', () => document.querySelectorAll('.map-layer-tile').forEach(tile => {
    if (!tile.textContent.includes(later)) return;
    tile.classList.remove('on');
    tile.disabled = true;
  }));
});
window.addEventListener('load', () => window.FishingMap ? tell({ kind: 'up' }) : failed(''));
`;

/** The app's look on the web map's buttons and cards. The base map, its layers and its pins stay the web app's. */
const LOOK = `
:root{--bg:${Skin.page};--panel:${Skin.solid};--panel2:${Skin.soft};--line:${Skin.line};--txt:${Skin.ink};--muted:${Skin.grey};--accent:${Skin.main}}
.map-search input,.map-search-list,.map-panel,.map-card,.map-tbar,.map-legend,.map-locnote,.map-pop .mapboxgl-popup-content{background:${Skin.solid};border:0;border-radius:20px}
.map-search-btn,.map-layers-btn{background:${Skin.solid};color:${Skin.ink};border-radius:15px}
.map-layers-btn.on{background:${Skin.main};color:${Skin.onMain}}
.map-hint{background:${Skin.main}}
.mapboxgl-ctrl-group{background:${Skin.solid}!important;border-radius:15px!important}
.mapboxgl-ctrl-group button .mapboxgl-ctrl-icon{filter:${Skin.dark ? 'invert(1)' : 'none'}}
.map-pop .mapboxgl-popup-tip{border-top-color:${Skin.solid};border-bottom-color:${Skin.solid}}
.map-card-pic{background:${Skin.sky};border-radius:14px}
.map-card-actions button{border-radius:14px;border-color:${Skin.line};font-weight:800}
.map-card-actions button.primary,.map-locnote button:not(.map-locnote-x){color:${Skin.onMain};border-radius:14px}
.map-layer-tile.on .map-layer-pic::after{color:${Skin.onMain}}
.map-layer-tile:disabled{opacity:.5}
.map-search-list button{border-bottom-color:${Skin.line}}
.mt-play,.mt-fill,.mt-thumb{background:${Skin.main}}
.mt-track::before{background:${Skin.line}}
.mt-ticks i{background:${Skin.grey}}.mt-ticks i.now{background:${Skin.blue}}
`;

export function mapPage({ language, top, layers }: { language: 'en' | 'zh'; top: number; layers: string | null }): string {
  const at = (file: string) => serverUrl(`/static/${file}`);
  const text = (value: string) => JSON.stringify(value).replace(/</g, '\\u003c');
  // `top`: the status bar's height (the web app's CSS takes it from env(), which a web view does not always give)
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
${STYLES.map((f) => `<link rel="stylesheet" href="${at(f)}">`).join('\n')}
<style>html,body{margin:0;height:100%;overflow:hidden;background:${Skin.page}}
.map-view,.map-view .map-full{height:100%!important}
.map-view .mapboxgl-ctrl-bottom-right{margin-bottom:12px}
.map-view .map-search,.map-view .map-panel{top:${top + 12}px}
.map-view .map-tools{margin-top:${top + 12}px!important}
.map-view .map-locnote{top:${top + 66}px}
.map-view .map-legend{top:${top + 70}px}${LOOK}</style>
<script>localStorage.setItem('fc-lang',${text(language)});${layers ? `localStorage.setItem('fc-map-layers',${text(layers)});` : ''}</script>
<script>${BRIDGE}</script></head>
<body><section class="view map-view"><div id="map-body" class="map-full"></div></section>
${SCRIPTS.map((f) => `<script src="${at(f)}"></script>`).join('\n')}
<script>${boot()}</script></body></html>`;
}
