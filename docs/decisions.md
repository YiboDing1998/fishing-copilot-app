# Decisions

## Decision (2026-12-12): Expo SDK 58 with expo-router, Expo Go first

Everything used runs in Expo Go (checked against `expo/bundledNativeModules.json`), so the app can be tried on a
phone with no native build. Routes live in `src/app/` as one-line re-exports of `src/features/*` screens.

## Decision (2026-12-12): preferences in expo-sqlite kv-store, not MMKV

MMKV needs a native build (nitro modules) and is not in Expo Go. Preferences are small and read once at start,
so the synchronous `expo-sqlite/kv-store` is enough; the web build uses `localStorage` (`src/storage/index.web.ts`).
No credentials are stored by the app: sign-in is the Flask server's session cookie, kept by the platform's cookie
store. Upgrade trigger: if a token-based sign-in comes, tokens go in `expo-secure-store`.

## Decision (2026-12-12): the pond uses the Blender plates, not three.js

The pond reuses the rendered shore and underwater images from the web app (`assets/pond/`) with Reanimated for
the swimming fish and the dive. A 3D engine in React Native would need a native build for little gain.

## Decision (2026-12-12): tabs and screens follow the web app 2.4.0 (Echo, Map, Community, Me)

The friend's 2.4.0 code is on `fishing-copilot-v2` main, so everything talks to that one Flask server with its
session cookie; the `/v1` FastAPI guesses for map and community were removed. Echo is the home tab (briefings,
cards waiting for an OK, reminders, chat); followed spots and past plans open from it. Map uses react-native-maps
(Apple Maps / Google Maps) instead of Mapbox GL, so it runs in Expo Go with no token; the layers (launches, spots,
depth contours, NOAA chart, my spots, catches) come from the same `/api/map/*` and posts endpoints. The web build
shows a note instead of a map.

Phase 2 (same day) added the rest; see the next decisions. Post photos load from `/api/posts/photos/*`, which
needs the cookie: check on a phone that images load before release.

## Decision (2026-12-12): a catch is a post; Log a catch uses the posts API

Log a catch (`/log`) follows the web app's 4-step composer: photos and one video go up first (`/api/posts/photo`,
`/api/posts/video`, the server's AI guess is only offered), then time and place (EXIF or video metadata, else the
phone's clock and location, else a pin), size, method and rig, and a review with the conditions of that hour
(`/api/posts/conditions`). Saving makes or edits a post (`/api/posts`), private or shared. The old `/api/v1` catch
log behind the Me collection is still there; when the friend moves the collection onto posts, drop it.
Date and time use `@react-native-community/datetimepicker` (in Expo Go; its config plugin only sets Android styles).

## Decision (2026-12-12): no phone push yet; the first-run page asks for location only

The web app's notifications are Web Push (VAPID) and the server has no endpoint for Expo / APNs / FCM tokens. So the
app registers no push token: the first-run page shows the four kinds of reminders, asks for location (sent to
`/api/reminders/prefs` for licenses and seasons nearby, refreshed once a day) and marks the account onboarded.
Reminders show inside Echo. Upgrade trigger: once the server stores Expo push tokens, add `expo-notifications`
(needs a development build; push does not work in Expo Go on Android) and register the token here.

## Decision (2026-12-12): conditions cards ported from the web app, drawn with react-native-svg

The conditions tab follows `conditions.js` / `wx_cards.js`: summary, river gauge, water sensors and reports, tide,
waves, hourly strip, weather chart and sun & moon, ordered by the kind of water. The astronomy and trend logic is a
direct port (`wx-logic.ts`, tested). Times show at the spot's own UTC offset from the forecast, so Texas and Florida
spots read in their local time (the web app always uses Pacific).

## Decision (2026-12-12): Echo laid out like a one-companion chat; floating glass tab bar

Jimmy asked for the Echo page and the tab bar to follow the Muse app's layout, in this app's own dark green and lime.
Echo now has round History (left) and followed-spots (right, with the urgent-rules count) buttons, Echo's portrait
with a name pill in the middle, the thread, and a round composer (+ for a new plan, mic). The followed-spot chips
moved behind the right button (`/following`). The ☰ button opens a side drawer from the left (new plan, followed spots, log a catch,
identify a fish, the latest 15 chats with a link to the searchable history, information sources); it closes on a tap
outside or a drag to the left (React Native's PanResponder, no gesture library). The mic only opens the keyboard (its own mic key dictates): in-app
speech recognition needs a development build. The right button is not a phone call: there is no voice chat yet.

The tab bar floats over the screens as a frosted-glass pill (`expo-blur`, in Expo Go; Android needs the
`dimezisBlurView` method for a real blur), icons only, with the open tab in a darker inner pill that slides on the tap with a small bounce (a spring bounded
by time and damping ratio, so long jumps do not overshoot far) while the tab's icon pops.
Because it floats, tab screens leave `useTabBarSpace()` at their bottom (`src/components/ui/tab-bar-space.ts`), the
one place its size is defined.

## Decision (2026-12-12): catch cards drawn like the prototype's card v2

The card front follows the H5 prototype (`fish-app/src/app.tpl.html` `.v2-*`): face lit by the family color (violet
for SR, gold for SSR), outlined English ghost name, big rotated fish cut-out, metal frame by rarity, and for SR and up
a color-dodge foil band that drifts plus twinkling sparkles (reanimated, so they respect Reduce Motion). The big card
in the viewer is 1 : 1.585, taller than the grid's 63 : 88, because the prototype's big card grows to fit its panel;
the back uses the same size so flipping keeps the shape. The fish shadow uses view shadows on iOS (they follow the
cut-out) and a CSS `drop-shadow` filter on Android and web.

## Decision (2026-12-12): gear is picked from a brand list, typed by hand only when missing

Adding gear starts from brand wordmark tiles (or a search over brands and series) and then the brand's series, saved
as `brand` + `model` (the server already stores both). The list (`src/features/collection/data/gear-catalog.ts`,
about 30 US brands, series names only) ships in the app on purpose; move it to the server when it needs updates
without a release or per-model specs. Accessories have no list.

## Decision (2026-12-12): screens slide over the theme color, not white

The navigator theme (`expo-router`'s `ThemeProvider`) and the root view (`expo-system-ui`) take the theme's background,
so pushes and the swipe back no longer flash white at the edges.

## Decision (2026-12-12): one way to make room for the keyboard

All keyboard handling goes through `react-native-keyboard-controller` (in Expo Go since SDK 54; `KeyboardProvider` at
the root), so things move in step with the keyboard, frame by frame, on iOS and on Android with edge-to-edge:
- scrolling forms (every `Screen` page, the log-a-catch steps, sign-in): `KeyboardAwareScrollView` scrolls the focused
  field above the keyboard;
- chat-style screens (Echo, messages, post comments, spot follow-ups): `KeyboardChatScrollView` for the thread and
  `KeyboardStickyView` for the input bar, both with the same offset (Echo: the room the floating tab bar takes; the
  others: the bottom safe area), so the bar rides on the keyboard and the latest messages rise with it;
- bottom sheets: the library's `KeyboardAvoidingView` (`padding`).
React Native's own `KeyboardAvoidingView` and keyboard listeners are not used: they jumped instead of following the
keyboard (Jimmy saw the Echo composer jump).

## Decision (2026-12-12): the collection page follows the prototype; uncaught cards are the normal card, locked

Jimmy asked for the prototype's collection page as it is: big title with the cards / pond switch, the dark collector
hero (level badge, title, ladder, all titles, rarity counts), underline tabs (all / caught / not yet), scrolling family
pills, star and sort menus, then the grid, in the app's green and lime. A species not caught yet shows the same card as
a caught one (photo, rarity frame, foil) under a dark veil with a lock, not a black silhouette. The star filter and
sort use the card level (uncaught cards count as level 0).

## Decision (2026-12-12): Echo shows a plan it links to as the prototype's trip card

When an Echo answer starts or links a plan (`echo.done` links and `[name](#/c/<id>)` in the text), the answer shows a
plan card built from that plan's latest job (`GET /api/conversations/<id>`, polled while it runs): verdict, best window,
air / wind / water / sunrise, the day's hours, illustrated spot cards, the first warning, the rule and the rig. The
prototype's bars were a bite score; the server has none, so the bars are the day's air temperature with the window
hours lit. Each plan gets one card, under the latest answer that mentions it. One request per card; fine for a chat
thread, cache it if a thread ever shows many plans.

## Decision (2026-12-12): the gear wall is arranged by dragging, and the order lives on the server

Long-press an item on the wall to lift it, drop it on another slot in the same row (rods; reels and line; lures;
accessories) to swap the two, or on an empty slot to move it behind the others. The order is saved with
`PUT /api/v1/me/gear/order` (all ids in wall order; the server keeps a `position` per item, and gear never arranged
comes first, newest first), so it follows the account rather than the phone. Touch handling uses React Native's
`PanResponder` (no gesture library added); the page stops scrolling while an item is lifted.

## Decision (2026-12-12): the card back is the angler's own catch post

Like the prototype (fish-cards.html `back()`): the newest own post of that species, one with a photo first, fills the
back: the photo over the top half fading into the family color, avatar / handle / spot, the day, length, weight,
water temperature and count, the caption, tags, rig, likes and "View post". Posts name the species in free text, so
`card-post.ts` matches the catalog's English name or the name in the app's language. The place on the back is the
post's county and state, never its coordinates: cards get screenshotted and shared, and spots are private. No post of
that species yet (catches logged through the collection have no photo): the species art and the last catches, with a
button to post one. Not caught: a dark locked back with the tips the front already has. The modal fetches the
angler's posts once each time it opens.

## Decision (2026-12-12): each pushed page is on the stack once; the card grid mounts in batches

Every screen of the signed-in root stack has `dangerouslySingular`: pushing a page (route plus its id) that is already
on the stack brings it forward instead of adding a copy, so several taps while a page opens leave one page. The
collection grid mounts the first four cards with the page and the rest six at a time in `requestIdleCallback` (React
Native removed `InteractionManager`), and `FishCard` is memoized so a filter, menu or opened card does not redraw all
faces. The collection stays cached in the Zustand store for the session (the Me page refreshes it); it is not written
to the device, because `src/storage` holds device preferences only. Catch photos use expo-image's memory and disk cache.

## Decision (2026-12-12): server data goes through TanStack Query and is cached on the phone

Jimmy asked for pages to open from cache. Server data is read with TanStack Query; a page shows what it loaded last at
once and refetches behind it when that is older than 30 seconds (or when the page comes back into view). The whole
query cache is persisted with `@tanstack/react-query-persist-client` to expo-sqlite's kv-store (`cacheStorage`; swap
in MMKV once the app ships as a development build, the persister keeps the same API), kept a week, thrown away when
`buster` changes. This replaces the "no account data on the device" rule (Jimmy agreed, 2026-12-12): the cache is
cleared on sign-in, sign-out (also when the server ends the session) and account deletion, so one account never sees
another's data. Images keep expo-image's own disk cache. No hand-made SQLite tables: those are for offline editing,
which the app does not do. Moved so far: cards, species, gear (the Zustand collection store is gone), both community
feeds, my posts, my profile and message threads. Other pages still fetch on their own and move when touched.

## Decision (2026-12-12): the map tab is mounted ahead of the first tap

Tabs mount lazily, and the map is the heaviest: the native map view starts its engine, tiles and pins on mount, so the
first tap on Map froze. The tab layout preloads `/map` (`router.prefetch`) 1.5 s after start, once the first screen
is up. The map's layers (followed spots, everyone's catches, my catches) come from the query cache, unchanged data keeps
the same arrays, and `MapCanvas` is memoized, so panning (which updates the zoom) or opening a pin no longer re-diffs
every marker. The Everyone feed query is shared with the community tab.

## Decision (2026-12-12): signing out forgets the cookie on the phone; an offline launch opens from the cache

From the review of PR #1. Signing out without a network used to leave the session cookie (90 days on the server) in the
phone's cookie store, so the next launch signed the same account back in. `authStore.clear()` now also calls
`clearSessionCookie()` (React Native's networking module `clearCookies`, which empties the app's whole cookie store; the
server cookie is the only one; on web the cookie is httpOnly and only the server can end it). The server session itself
still ends only when it expires or a sign-out reaches the server.

An offline launch used to stop at a retry screen. The session check now waits for the cache to be read back, and the
last `/api/auth` answer is kept in the query cache under `['auth']`. With no network (`ApiError` code `network`, not a
server error) the app opens as that account and pages show their cached data; the first server answer settles the
session (a 401 signs out). The cache, `['auth']` included, is emptied on every sign-in, sign-out and account deletion,
so after signing out an offline launch shows the retry again. Echo and pages that still fetch on their own show their
own error offline until they move to the query cache.

## Decision (2026-12-19): the pond is a rendered lake, My gear is the garage on its shore

Jimmy asked for both pages to be redone. Both are Blender renders (Cycles), not drawn in the app: the scene scripts and
`make_assets.py` live in the project files (`fish-pond/blender/lake/`), and `make_assets.py` writes the pictures under
`assets/pond` and `assets/garage` and the numbers the app needs into `src/features/collection/data/scenes.ts` (which
area of a picture is water, where the garage stands, where each pegboard and boat goes). `scenes.ts` is generated; to
change it, render again.

- **Pond**: one lake seen from the shore in one wide picture the page pans and zooms across (see the 2026-12-20
  decision below), and an upright and a sideways picture for under water. Tapping the garage on the shore opens My gear.
- **Moving water** (Jimmy, 2026-12-20): the waterfall runs. The render makes one 2-second loop of the falls (24
  frames, the water's pattern moved on each frame); `make_assets.py` keeps only the pixels that move as an animated
  WebP, and `PondScreen` lays it over the still picture at the place `scenes.ts` gives.
  The falls were made larger the same day (Jimmy: too small to notice): the curtain 2.6 times as wide on a cliff a
  third higher (`lake_above.py --fw 2.6 --ck 1.7`).
- **Garage** (`GarageScreen`, the route is still `/me/gear`; replaced by the 2026-12-21 decision below, one wide
  picture with four walls): the whole garage on one screen, with no sideways swipe
  (Jimmy, 2026-12-19: first a flat front view of one wall was rejected, then a doorway view that showed one boat at a
  time). Two gear walls across the back, two boat bays side by side in front of them, boats bow to the doors. It has
  an upright and a sideways picture of the same room, both from in front of the doors with the roof and the front wall
  left out: upright from high up so both boats and both walls fit a tall screen, sideways from 3 m. Both cameras look
  level with the lens shifted, so the pegboards stay rectangles and the wall previews are laid over them without a
  perspective transform. A wall opens its close view and from there `GearWallScreen` (`/me/gear-wall?wall=n`), the
  old gear page with a wall picker (see the 2026-12-20 decision below).
- **Boats** are gear of kind `boat` on the server with the type (rowboat, canoe, kayak, jon, bass) in `spec`
  (LuyangG42/fishing-copilot-v2 PR 167). `src/services/api/gear.ts` splits the server's one list into wall gear and
  boats. The first two boats in the saved order are parked (Jimmy, 2026-12-19: at most two), in the left bay and then
  the right; choosing a boat for a slot swaps places in that order (`PUT /api/v1/me/gear/order` with the boats' ids
  only). A parked boat is a cut-out picture rendered by the same camera with its floor shadow, laid over the empty
  garage, so there is one picture per boat type, slot and orientation (20).
- **Limits on purpose**: two slots and two walls (four walls since 2026-12-21; a wall holds 4 rods, 6 reels and lines, 8 lures, 6 accessories;
  wall n shows the next ones). More boats stay owned and can be swapped in; more gear is in the wall page's list.
- **Rotation**: `app.json` allows every orientation and the `expo-screen-orientation` config plugin starts the app
  upright; the root layout locks upright, and only the pond and the garage unlock while they are open
  (`useFreeRotation`). Other pages are not laid out for a sideways phone.
- The persisted query cache's `buster` went to `'2'`, because the cached gear answer changed shape (`boats`).
- **Time of day and weather** (Jimmy, 2026-12-20: by the angler's own local time and the weather where they are). The
  lake is rendered from the same camera at dawn, by day, at dusk and at night, each under a clear and an overcast sky
  (an overcast dawn and dusk are one picture), with a waterfall loop for each: 7 pictures. The clear
  day is lit as full sunshine (Jimmy, 2026-12-20: the first clear day did not feel sunny).
  - The server answers `GET /api/v1/me/sky` (LuyangG42/fishing-copilot-v2 PR 168): clear, cloudy, rain or snow this
    hour, and today's sunrise and sunset, at the rough location it already keeps for reminders (sent when Echo opens).
    The phone asks no weather service itself, because the forecast key belongs on the server, and the pond sends no
    location.
  - `lookAt` (`src/features/collection/sky.ts`) picks the picture: dawn from 30 minutes before sunrise to 45 after,
    dusk from 25 before sunset to 45 after. Clear weather shows the clear pictures; cloudy, rain and snow show the
    overcast ones, with rain or snow falling over them (`Falling`: tiled copies of one seamless square sliding down).
    A change of picture cross-fades.
  - Without an answer (no location stored, the server not yet on PR 168, offline with nothing cached) the pond goes by
    the phone's clock under a clear sky, sun up from 6:30 to 18:30.
  - **Limits on purpose**: snow falls but does not lie on the ground, and there are no seasons yet (both wait for the
    seasons work). Thunder shows as rain, fog as overcast. The picture under water and the garage are not rendered per
    time of day; under water a dark layer stands for the missing light. Render more looks when these are noticed.
- **Fish in the lake** (Jimmy, 2026-12-20: the fish the angler has caught should show in the lake's surface, real and
  good to look at). `SurfaceFish` draws each caught species as a dark shape under the surface, seen from above: one
  drawn swimming loop per fish family (`fish_surface.py`; the catalog has side-view photos only, so a species shows as
  its family's build), flattened the way the shore camera flattens the water. Each fish circles an oval of open water
  that `make_assets.py` finds in the render's mask (clear of pads, dock, boats and shore), rises into view and sinks
  out of it, and leaves a ring where it rose. The light dims them (hardly seen at night).
  - **Schools** (Jimmy, 2026-12-20: the shadows are fine, add schools swimming): three schools of small fish, always
    there whatever has been caught, each on its own oval in the widest open water (`schools` in `scenes.ts`, further
    from pads and the dock than a single fish needs). A school is rows of one small sprite that sway against each
    other; it does not rise or leave rings.
  - **Limits on purpose**: at most 8 fish at once (the first owned cards); they are larger than true scale, or a
    phone would not show them; they cannot be tapped from the shore (diving shows the cards). All fish run off one
    10-minute clock on the UI thread.
- Later, not built: the same lake by season (Jimmy, 2026-12-19).

## Decision (2026-12-20): the pond is one wide picture to drag and zoom; the garage has close views; boats are picked from makers

After Jimmy's first look on his phone (2026-12-20): he wanted to slide the lake left and right, zoom in on details, see
wind, birds and ripples, turn the phone with a button, read the gear walls from the garage view, and pick boats from
real makers instead of naming them.

- **One wide picture.** The lake is rendered once per look by the upright camera opened to 84 degrees (3778 x 2338),
  instead of one upright and one sideways picture. `PondScreen` shows it as small as still covers the screen: an
  upright phone sees its middle and drags to both shores, a phone on its side sees its whole width and drags up and
  down. Pinch zooms in up to 2.6 times (the render holds about one picture pixel per screen pixel at zoom 1).
- **Drag and pinch** are React Native's `PanResponder` driving reanimated shared values (`use-pan-zoom.ts`): a finger
  that moves less than 6 px is still a tap on the water or the garage. No gesture library was added:
  `react-native-gesture-handler` is in the tree only through expo-router, and one drag-and-pinch does not need it.
  The pond route turns off the swipe-back gesture (`gestureEnabled: false`), which fought the sideways drag on the
  phone; the back button leaves the pond.
- **Wind and ripples.** `ripples.py` (with `make_assets.py`) puts every water pixel back on the lake's plane with the
  render's camera matrix and sums wind waves there in metres, so they shrink toward the far shore like the rendered
  water. Only the lit side of the crests is kept, as thin streaks lying across the view, and only inside a few patches
  of ruffled water (about a third of the lake); the rest of the water stays as rendered. One 3.6 s animated WebP laid
  over the water for every look, dimmer at dawn, dusk and night and under cloud. The first version scattered round
  white glints over the whole lake, which read as confetti (changed 2026-12-20). Trees do not sway: the shore is a
  still picture.
- **Birds** (`Birds.tsx`) are drawn by the app: a far skein along the mountains, a few low over the water, one bird
  flying out, on a 96 s clock; none at night or in rain and snow.
- **Turn button** (`TurnButton`, pond and garage): turns the screen sideways and back with `expo-screen-orientation`,
  for phones that keep rotation locked.
- **Garage close views.** Tapping a gear wall in the garage cuts to a rendered close view of that wall (upright: one
  per wall; sideways: both walls in one picture); tapping the wall there opens `GearWallScreen`. Back steps out of
  the close view first. The garage pictures are rendered at phone size (1170 x 2532 and 2532 x 1170), because the
  first ones were soft on a phone.
- **Boats have no name of their own.** Adding one is type, then maker, then model, from the static
  `data/boat-catalog.ts` (makers and model series sold in the US, by type; static on purpose, like the gear catalog;
  "other" for a boat not listed). The server still requires a name for every gear item, so `gearApi.addBoat` sends
  the maker and model as the name, or the type for "other"; it is not shown anywhere.

## Decision (2026-12-21): the garage is one wide picture from the doorway, with gear walls on three sides

Jimmy on the garage on his phone (2026-12-21): the high front view "looks bad, why did the slanted view go", the
cabinets and boxes looked fake, and "the garage cannot be slid left and right to see both sides; the side walls can be
gear walls too". He approved the test pictures of the new view the same day.

- **One wide picture** rendered from the doorway, looking in at a slant (`garage_in.py --view pano`, a camera 3.3 m up
  with a 100 degree view). The page pans and zooms it with the pond's `usePanZoom`; it opens on the back wall. The
  earlier rule "everything on one screen, no sideways swipe" is dropped, and with it the separate upright and sideways
  pictures of the room. Swipe-back is off on `/me/gear` as on the pond, because it fought the sideways drag.
- **Four gear walls**: two on the back wall, one on the left wall, one on the right (`WALLS = 4`, 96 slots).
- **Gear on a slanted wall.** The camera no longer looks level, so a wall is a four-cornered patch of the picture, not
  a rectangle (`scenes.ts` gives each wall's corners). `WallOnPicture` draws a wall's gear as one SVG: every item's
  picture goes into a group with a matrix that puts its ends and its upright where the wall has them (`quadMap`). A
  view-level perspective transform was not used: it needs another style key on the web (`matrix3d`), and on Android
  React Native takes a matrix apart into rotation, scale and shift, which can lose part of it. The cost is that the
  view's bend inside one item is left out (a rod on a side wall is as thick at its far end as at its near end).
- **Taps.** A slanted wall does not fill its box, and the corner it leaves is floor in front of a boat. A press in a
  wall's box is checked against the wall's corners (`inQuad`, with `usePanZoom().spot`); off the wall it goes to the
  bay there.
- **Close views**: one per wall and per way of holding the phone (sideways, the two back walls share one). They are
  laid over the garage, which stays where it was dragged to.
- **Boats**: one cut-out per boat type and bay (10), drawn far bay first.
- **The gear is rendered too.** The flat drawings from the prototype looked like stickers on the rendered pegboards.
  `gear_models.py` (project files) builds the same 14 items (3 rods, 2 reels, 2 line spools, 4 lures, a licence, a
  landing net, boots) and renders each straight on with its hooks and its shadow on a clear background;
  `make_assets.py` writes them to `assets/gear` and their sizes to `data/gear-art.ts` (generated). An item's picture
  is still picked by its id. The same pictures are used on the gear wall page and in its list (`GearArt`), where a rod
  shows its handle end, because a whole rod is a hairline in a thumbnail. The SVG gear drawings are gone from
  `art.generated.ts`. Small items are larger than life next to the rods on purpose, to read on a phone.
- Not checked on an Android phone; the gear pictures inside an SVG group are checked in Chromium only.

## Decision (2026-12-21): a gear list page; the add button moves; grid cards hold still

Jimmy, on his phone: the add button belongs bottom right in the garage, the top right corner should open a plain list
of the gear he owns, and the card collection did not scroll smoothly.

- **Gear list** (`/me/gear-list`, `GearListScreen`): everything owned in plain rows, kind by kind, then the boats with
  the bay they are parked in. Tap a row to say how often the gear is used or to remove it (`GearActions`, shared with
  the wall page). It replaces the "all gear" list that was under the wall on the wall page, so there is one list.
  The whole list is on the page, without paging: fine for the few dozen items an angler has.
- **Changing and removing gear** go through `useUpdateGear` / `useRemoveGear`, which reload `['gear']`.
- **Garage corners**: the list top right, the add button (accent) bottom right; the hint keeps clear of it.
- **Grid cards hold still.** In the grid a card's foil and sparkles no longer move, and the card is kept as one
  picture (`shouldRasterizeIOS`, `renderToHardwareTextureAndroid`). Before, every SR and rarer card ran two
  animations all the time, on screen or not, and each card on screen was drawn again on every frame of a scroll: about
  twenty soft shadows that follow their content, the foil's colour-dodge blend, two SVG layers. The opened card still
  moves. Reasoned from the code, not measured on a phone; if the grid still stutters, the next step is a virtualized
  list.

## Decision (2026-12-22): glass on the Echo header is the system's on iOS 26, a blur elsewhere

Jimmy asked for the Echo header and its buttons in clear glass, with the chat passing under them. `components/ui/glass.tsx`
draws it: `expo-glass-effect` (Apple's Liquid Glass, included in Expo Go) on iOS 26, an `expo-blur` surface with a tint and
a bright edge on older iOS and the web, and the tint alone on Android until its blur target is set up. Echo's portrait
stays solid: glass does not show through other glass.

## Decision (2026-12-22): Echo's ＋ opens a menu; attachments travel as lines of the message

Jimmy asked for the composer's ＋ to open a menu with album, camera, plans, gear (mine or any), posts (mine or others')
and a location. `/api/research` takes text only, so attachments are lines at the end of the message
(`features/plan/attachments.ts`) that Echo reads as text and the chat shows as cards; plans and posts keep their link.
A photo is sent as the fish `/api/fish/identify` sees on it: Echo cannot look at pictures, and a photo with no fish is
refused with that explanation. "All gear" is the add-gear catalog. Of others' posts only the facts go along, not the
note. Upgrade: attachment fields (and the picture itself) on the server endpoint. The new-plan page the ＋ used to open
is in the side drawer and at the top of the plan picker.

## Decision (2026-12-22): under water is one wide picture too; the garage's roof is built and lit

Jimmy, on his phone: under water looked ugly and small, and the garage's roof was a blur that made the picture look
fake.

- **Under water**: one wide rendered picture (`lake_under.py --view pano` in the project files), dragged and zoomed
  like the shore with its own `usePanZoom`. The camera stands on the floor in 7.4 m of water and looks level, a
  little up: surface and sun shafts overhead, weeds and a reef in the middle distance, a stone arch, a drowned tree
  and rock pinnacles fading into the haze, the dock away to the left. The two pictures per way of holding the phone
  are gone. Fish swim the whole width of the picture at their own pace (`SwimmingFish` goes by speed, not by a fixed
  time per lane), and food dropped by a tap draws the ones nearby.
- **Fish at their own distance** (Jimmy, the same day: smaller fish, the far ones smaller still, so the water looks
  bigger): every fish under water has a distance from right in front to the back of the water, spread evenly. Its
  size goes by the picture's height and falls to two fifths at the back, where it is also slower and paler; far fish
  keep to a band round eye level and are drawn first. A small far fish keeps a finger-sized touch area.
- **Garage roof**: joists front to back under pine boards, blocking, tie beams with knee braces, a plate round the
  walls, a conduit to the lamps; a soft light from below stands in for what the floor throws up on a bright day. The
  plate is rendered at full size (3240 x 2532) with more samples, because the dim top of the old plate had been
  smeared by the denoiser. The wall boards have a finer grain, the mounted fish is a bass.
- **Garage windows**: seen close they were a white slab with black squares on the bars. The pane mirrored the light
  that stands in front of it, and the bars crossed in one plane. The pane no longer shines, the bars are a few
  millimetres apart in depth, that light is dimmed so the painted frame keeps its shading, and firs against the sky
  are outside. Only the window pieces were rendered again and laid into the finished pictures (`run_win.sh`,
  `patch_win.py` in the project files).

## Decision (2026-12-22): labels sit over the zoomed pictures; the garage can be pinched smaller than the screen

Jimmy, on his iPhone: text went blurry whenever he zoomed in, and held upright he wanted to pinch the garage small
enough to see where all four gear walls are.

- **Labels** (`components/Pinned`, new): the garage's label on the pond and an empty bay's label in the garage were
  children of the zoomed view, scaled back by 1 / zoom. iOS draws such text once and stretches the bitmap, so it went
  soft. They are now drawn over the picture, follow their point through `usePanZoom`'s `x`, `y` and `zoom`, keep
  their own size and land on whole screen dots. They take no touches; the box in the picture does. Not checked on a
  phone when written: the web build cannot show this blur.
- **Smaller than the screen**: `usePanZoom` takes a smallest zoom (`min`, 1 by default). Below 1 a side shorter than
  the screen stays in the middle and does not glide. The garage passes `screen width / picture width`, so upright it
  shrinks until the whole garage is across the screen; sideways that is 1 and nothing changes. Round it is plain
  dark, and its top and bottom edges fade into that. (The first try put the same picture behind it, drawn small and
  stretched back as a cheap blur: an iPhone drew that copy sharp, three garages stacked. Jimmy: "这不对吧".) The
  pond keeps 1.
- **The four walls under the small garage** (`components/WallTiles`, new): one picture cannot show both side walls
  on an upright phone (100 degrees across its width would need about 137 degrees of height), so the band of the
  whole garage parks under the title (`usePanZoom`'s `park`) and the room below it holds the four gear walls as
  tiles: each wall's close view cut to its pegboard with its gear on it; a tap opens the wall's page. They fade in
  as the picture nears its smallest and take touches only there. Drag and pinch are now taken by the whole screen,
  not by the picture, so the band can be pinched open from the tiles. Jimmy was shown a mock-up and asked to choose
  between this, the plain band, and turning the screen sideways; this was built while waiting for his answer.
- Jimmy on the tiles (2026-12-23): "为啥墙1我有俩鱼竿，小墙只显示了一个". A tile was cut to the room it had, which took
  the top rod row and part of the shelf. A tile now always has the pegboard's shape and shows the whole wall; on a
  short screen the tiles are narrower instead.
- Jimmy (2026-12-23): a tap on a tile picks that wall (green ring), only a tap on the picked one opens its page.
- Jimmy (2026-12-23): with a wall picked, the plus adds gear to that wall. Gear had no wall of its own (each row
  filled wall 1, then wall 2, ...), so every item now has a saved `wall` on the server (fishing-copilot-v2 PR 167):
  `hangOnWall` shows a wall's own items, the add sheet opened from a picked tile or from a wall's page sends that
  wall, and says so when the wall's row for that kind is full instead of hanging the gear elsewhere. Added from the
  list, gear goes to the first wall with room (the server decides). For a server without the field, the mapping in
  `services/api/gear.ts` fills the walls in order as before; delete that once PR 167 is deployed. Not built: moving
  gear from one wall to another in the app (the server takes `wall` on PATCH).

## Decision (2026-12-23): the pond can be pinched out to the whole lake

Jimmy: "鱼塘为啥没法缩小". Held upright the pond showed a part of the lake's width and could only be zoomed in.

- Both pictures (shore and under water) take `usePanZoom`'s `min`: on an upright phone they shrink until their
  whole width is on the screen. Sideways nothing changes: the whole width is there already.
- At their smallest the two lie one over the other, the lake and under it its water, with the sky going on above
  (each look carries its sky's colours and its bottom edge's colour in `scenes.ts`, measured from the render by
  `make_assets.py`). The one not being moved is a still picture; a tap on it changes over to it. No repeated or
  enlarged copy of a picture as a backdrop: he rejected that on the garage.
- The night's dark water lies inside the under-water picture now, not over the whole screen.

## Decision (2026-12-22): Echo's face is the seal in a green bucket hat

Jimmy picked the seal from the logo candidates as Echo's avatar, with the hat in green instead of coral.
`assets/echo.webp` is that picture recolored (the fish stays coral) and cropped so the face fills a circle. The brand
mark on the sign-in and new-plan pages and the app icon are unchanged.

## Decision (2026-12-23): every catalog species has a photo

Jimmy, after unlocking all cards: "为啥很多鱼的形象没展示出来". Only 11 of the 32 species had a cut-out; the rest were drawn
as grey silhouettes. The other 21 now have one: research-grade iNaturalist photos under CC0 or CC BY 4.0 (from
iNaturalist's open data set), background removed, levelled, head to the right, at most 760 x 430. Credits are in
`PHOTO_CREDITS`, shown under the card grid. Small repairs on the pictures: a thumb over the whitefish's belly, a strap's
shadow on the lingcod, a lure and a ruler taken out, the chum salmon's green underwater cast. A species added to the
catalog later still falls back to `FishSilhouette` until it gets a photo.

## Decision (2026-12-23): every catalog species has card skills

Jimmy: "有的鱼卡片没写技能啊". `CARD_FACTS` had 11 of the 32 species; the other 21 now have two skills, a temperature
range, a time, a bait and what puts the fish off, in English and Chinese. Habits come from the server's sourced
species notes (`copilot/species_content.json`: WDFW, ADF&G, NOAA) where it has them. Temperatures come from published
preference studies and agency or angling pages. Weakest: black rockfish (a FishBase model), rock bass (only a range for
its family), sockeye, pink and chum salmon (one lab study of young fish). Best time, bait and what to avoid are common
angling advice where the notes say nothing, so an angler should look them over before launch.

## Decision (2026-12-23): neutral pages, green only on buttons

Jimmy: "首页背景太绿了，换淡一点或者就是简单的黑白色，只有那些按钮还保持绿色". The greens in `src/theme/colors.ts` for pages,
cards, lines, greyed text and the user's chat bubble are now neutral greys, light and dark. Accent and status colours are
unchanged. The colours are shared tokens, so every page follows, not only Echo's. A trial: he wants to see it first; to
undo it, revert this commit.

## Decision (2026-12-25): the whole app wears the "bait box" look

Jimmy chose the fifth of the five visual schemes (colour blocks, bold type) for every page, and asked to keep the
glass tab bar. It replaces the neutral pages above. The rules, so new pages come out the same:

- **Colours** (`src/theme/colors.ts`, `Block` in `tokens.ts`): a cool grey page, white tiles, ink for text, the main
  button and outlines. Lime, cobalt, coral, pink and periwinkle are blocks (a tile, a tag, a button), never text on
  the page: accent-coloured text is `accentText` (cobalt on light, lime on dark). Text on a block is `Block.ink`, on
  cobalt white. Tiles have no hairline border; `border` is only for a white shape that can land on a white tile.
- **Light first.** The look was designed light; dark keeps the blocks on an ink page. A new install starts on light,
  and the stored choice uses a new key (`look-mode`), because a choice made for the old look says nothing about this
  one. The setting on Me still offers light, dark and system.
- **Type** (`Fonts`, `Typography`): three font files in `assets/fonts`, each its own family: Bricolage Grotesque for
  Latin and digits merged with a subset of Noto Sans SC for Chinese (both SIL OFL 1.1, licences beside the files;
  renamed "BaitBox" as the licence asks for changed fonts). `scripts/build-fonts.py` rebuilds them; the subset is
  GB2312 level 1, the fish-radical block and every character in `src/`, so each file stays near 1.3 MB (under the
  2 MB limit). A character outside it shows in the phone's own font. Set `fontFamily`, never `fontWeight`: a weight
  on top of a single-weight family makes Android and the web draw a fake bold. Titles are black, labels bold,
  running text medium. The catch cards (`FishCard`, `CardBack`) keep their own type: they are artwork.
- **Shapes** (`Radius`): tiles 24, buttons and inputs 18, chips and tool buttons 14 to 16, tags 8 to 10. No pills:
  `Radius.full` is for round things (avatars, dots) only. A thick ink outline marks what you type into, tags on
  photos and floating buttons.
  The card collection page (`CardsScreen`, `CardModal`) is an exception too (Jimmy, 2026-12-25: the block version
  was "不好看", design back to before, theme kept): it keeps its pre-restyle design, with the gradient hero card,
  pills, leaning figures and the rarity counts inside the hero; only the fonts and the palette are the theme's (hero
  from a cobalt corner into ink, lime for what is reached). Figures lean by `skewX`, since the fonts have no slanted cut.
  Echo's own composer is the exception (Jimmy, 2026-12-25): he tried the ink-outlined block, then a pill with a
  round mic, and asked for the box from before the restyle back, "the clear glass one". It has that box's shape (24
  corners, line icons, its own small round send button in the accent colour) on the shared `Glass` surface, like the
  header's buttons; before the restyle it was a flat pale box, never glass. Do not give it the ink outline or
  `SendButton` again.
- **Icons**: lucide with one stroke width for the whole app (`LucideProvider` in `src/app/_layout.tsx`); pass
  `strokeWidth` only where a shape must be heavier (the plus, the send arrow).
- **Shared pieces**: `ToolButton` (the white square icon button: back, close, page tools), `SendButton`, and the
  existing `Button`, `Chip`, `Card`, `RowItem`, `Sheet`, `TextField`, `Badge`. A sheet is page-coloured, so tiles and
  chips look the same on it as on a page.
- **Tab bar**: unchanged glass pill (`src/components/app/tab-bar.tsx`); only its colours follow the palette. Its
  icons (Jimmy, 2026-12-25): Echo's face for Echo, a globe for the map, a fish for the community (he turned down
  two people and then speech bubbles), a person for Me. Echo's face has no ring when its tab is open (he asked for
  the ring to go); the sliding pill marks the open tab.
- **Status blocks** (`ToneBlock`): a status (go, ok, warn, bad, muted) is shown as a block with ink text: the
  verdict at the top of a plan and of a spot page, and every `Badge`. The best fishing hours sit on cobalt with
  white type.
- **Charts and the map**: one colour per measured thing in `WXC` (`src/features/plan/conditions/wx.tsx`), picked to
  read as a line on a white and on a dark tile; the fishing window behind a chart is `accentSoft`. Map pins
  (`PIN` in `src/features/map/map-types.ts`) are small blocks with an ink outline.
- **Over pictures** (garage, pond, the map): the same white `ToolButton`s, labels as lime tags with an ink outline,
  hints and titles on an ink block, the add button a coral block with an ink outline.

Content, wording and the order of things on each page did not change with the look.

## Decision (2026-12-25): settings are a section of their own, after Circle's

Jimmy: "你看看设置页面，缺少啥功能，你去参考 Circle 里的设置功能很全面了已经…补充完整". The seven rows that sat at the
bottom of Me became `/settings` (home with search) and the pages behind it, in `src/features/settings`. Me has one
way in: the round settings button at its top right (Jimmy, the same day: "应该在我的右上角加一个设置按钮，然后所有设置相关
的内容都在那里面"). The two rows Me first had at the bottom are gone. Where the button sits changed twice that day with the page's look;
see the decision on Me below. Echo and the AI's settings went in with the rest at first and came back out five days
later; see "Echo and the AI's settings open from Me" below. What Circle has that a chat app needs and this app does not (chat backup,
auto-reply, message receipts, device list, 20-odd more) was left out on purpose; the settings doc lists them.

- **No switch without something behind it.** Phone notifications, a device list, changing the email, password reset by
  email, "check for updates" and feedback are not in Settings because the server cannot do them yet. Add the row
  when the server can.
- **Language** has three choices: follow the phone, 中文, English. "Follow the phone" stores nothing
  (`languagePreference()`), so a later change on the phone is followed. The account's language on the server (what
  reminders are written in) follows what the phone shows: `authStore` tells it at launch and on every change. The
  phone decides, not the account: two phones in two languages each keep their own, and reminders use the last one.
- **Settings kept on the server** go through TanStack Query with the new value shown at once and rolled back with
  the server's sentence if it is refused (`useSetting` in `src/features/settings/queries.ts`). Keys:
  `['reminders', 'prefs']`, `['messages', 'settings']`, `['posts', 'settings']`, `['echo', 'permissions']`,
  `['memory']`, `['people', 'blocked']`, `['server', 'version']`.
- **"Reminders use my rough location"** is this phone's switch (`reminders.locationOff` in device preferences): off
  stops `sendLocation()` from reading or sending anything and asks the server to forget what it has. If the server
  cannot be reached the switch goes back on, so it never says off while the server still holds a location.
- **Clearing the cache** (`clearCachedPages`) keeps `['auth']`, so the app stays signed in and still opens offline.
  The picture cache is cleared too but has no size on the page: expo-image does not report one. Showing it would
  need expo-file-system and a development build to be right (in Expo Go the pictures are in Expo Go's own cache).
- **Change password and "sign out other devices"** need the server's `POST /api/account/password` and
  `POST /api/account/sessions/revoke`; **who can message me** needs `/api/messages/settings`; **blocked people**
  needs `/api/people/blocked`. On a server without them the row answers with the server's "Not found". A wrong
  current password is a 403 there, because the client signs out on any 401.
- **Terms and privacy policy** (`settings.legal.*` in the locale files) are the beta's plain-language text, written
  from what the app and server do today. Before a store release: have them reviewed, and add who operates the
  service and a contact address. The policy says to delete unwanted posts before deleting the account, because the
  server's `main` does not yet remove posts with the account.
- **Licenses**: `src/features/settings/licenses.json` is written by `node scripts/licenses.mjs` from
  `package.json`'s dependencies; a test fails when a dependency is missing from it.

## Decision (2026-12-25): Me has a picture behind its head; below it the page is the theme's

Jimmy, with a picture of the "lake glass" mock-up of Me: "这个背景图也太小了，整个页面也不好看，做成这个效果的". Me is
the one tab that does not use `Screen`. It keeps the look's fonts and its lime and coral.

- **The picture** starts at the page's top edge, lies behind the head (face, name, counts, the three buttons) and
  stays put while the page scrolls: my cover photo, or without one the lake of My pond as it looks at this hour
  (`lookAt`, the same answer the pond page uses), drawn larger than the screen with the waterfall left of the name.
  How much it is dimmed behind the name depends on the hour (`SHADE`); the sky at the very top is left clear, or a day
  picture turns grey. Its height is the head's, measured, so a long bio does not run off it.
- **Below the picture the page follows the theme.** The first build faded the picture into near-black and kept the
  whole page dark in both modes; on his phone in light mode he said: "下面的部分分成黑白主题做，现在是黑色的，但是主题是
  白色的，看着很奇怪". So from "My collection" down it is `colors.background` with theme type, light or dark, and that
  part covers the picture as it scrolls up. The picture's lower edge melts into the page colour (`melt`).
- **Type on the picture is fixed white** in light and dark mode, like type on a colour block, and the status bar is
  light while the tab is open. `Glass` takes `scheme="dark"` for the buttons on it: glass that does not follow the
  app's mode.
- **Pills are allowed here**: the three glass buttons (Edit profile, My posts, Messages) and the round settings
  button are the picture's shapes, as he showed them. The rest of the app keeps "no pills".
- **My page** has no button any more: a tap on the face or the name opens it (the mock-up has three buttons).
- **The settings button** is the round glass one at the top right. He first had it float on the old profile card's
  cover as a white square and disliked it there ("不要放在背景里吧，不好看"), then asked for the card's white part; that
  card is gone, so on this page it is glass like the other buttons. `ProfileHead` is other people's profile only.
- **My collection**: the fish cards on a `surface` tile with the caught count in the accent colour (glass has nothing
  to show on a plain page), then My pond and My garage as two pictures side by side (`assets/garage/thumb.webp` is
  `garage.webp` at 600 wide; their labels are white on the picture in both modes). The mini gear wall the old tile
  drew is gone, and with it `mini` in `GearWallView` and `wallSlots`.

## Decision (2026-12-25): profile photos are picked whole, with the app's one photo sheet

On Jimmy's iPhone (iOS 27.4, Expo Go) neither "更换背景" nor the avatar did anything: his local server's log shows
the edit page opened three times and not one `POST /api/people/me/photo` from the phone, ever, while saving the name
(`PATCH /api/people/me`) had worked. The edit page was the only place that asked the picker for its crop step
(`allowsEditing`), which on iOS is the old `UIImagePickerController`; every other page (posts, Echo, fish ID) uses the
system photo sheet. What exactly failed on the phone was not seen (no error reached Metro's log).

- The cover and the avatar are now picked like every other photo: no crop step, the whole photo is used, and the
  server re-encodes it without EXIF as before. (Since 2026-12-31 the app sends a redrawn JPEG, not the file: below.) The cover fills the picture on Me, which a
  square (iOS) or 3:1 (Android) crop never fitted; the avatar is drawn round from the photo's middle.
- A picker or upload that fails says why in an alert; before, a picker error was not caught.
- The upload waits 120 s like a post's photo, not the 20 s of an ordinary call.
- If he wants to choose the part of the photo for his avatar, add a crop step of the app's own; do not go back to
  `allowsEditing` without seeing it work on a phone.

## Decision (2026-12-30): Echo and the AI's settings open from Me, not from Settings

Jimmy, five days after everything to set had gone behind the settings button: "关于echo的内容和ai的设置移动到我的里面，
不要放在设置里". Settings is for the app (account, notifications, appearance, privacy, permissions, storage); what
Echo knows about me and how the AI works for me belong to me.

- **Me has an "Echo" block** under My collection: "Echo & memory" (with how many things it remembers) and "Sources".
  They are rows, not the lists themselves, so Me stays short; the pages are `/me/echo` and `/sources`.
- **Settings has neither**: no row on its home, nothing in its search, no link from Privacy. A search for "memory"
  there finds nothing on purpose. Do not add a second way in.
- **"Tailor my plans with my fishing log"** moved from Privacy to "Echo & memory": it is a setting of the AI. Privacy
  keeps who may message me, blocked people and the reminders' rough location.
- **Reminders stay in Settings** ("Notifications & reminders"): they are the app's notifications, even though Echo
  writes them. Not asked about; move them if he says so.
- The page's code is `src/features/me/EchoMemoryScreen.tsx`, its copy is under `me.echo.*`; its server hooks are still
  `useSetting` ones in `src/features/settings/queries.ts`. The privacy policy now says where the two switches are.

## Decision (2026-12-25): community posts filled out (following, search, pages, saves, replies, reports, blocks)

Jimmy asked for the post features the community was missing. The server side is fishing-copilot-v2 PR 169; the app
side is this entry. What was chosen, and what was left out on purpose:

- **Needs server PR 169.** Against an older server the feeds, a post and its comments still open: the mapping layer
  in `src/services/api` fills in what that server does not send (no saves, no reply fields, no `next`, no `blocked`,
  no `on`), and each of those lines says it can go once PR 169 is deployed. The new actions (save, like a comment,
  reply, report with a reason, block, Following, search) show the server's own error until then.
- **Tabs**: Following, Nearby, Everyone ("All" in English: three labels and two tool buttons have to fit a 375 pt
  phone). Nearby opens first, as before.
- **Pages**: a feed and a search load one page at a time. The server sends `next` (a cursor, null at the end) and
  the app sends it back as `before`; `useFeed` and `usePostSearch` are infinite queries and `Screen` has
  `onEndReached`. Later Nearby pages are asked around the same point as the first, so the phone is located once per
  refresh; that point is kept in memory only (2026-12-31, below). Saved, Liked and My posts are not paged (the server returns the newest 100):
  page them the same way if anglers get near that.
- **Search** results stay in the cache for five minutes, not the week other lists do.
- **Comments** have two levels: a reply to a reply hangs under the same first-level comment and names whom it
  answers. A thread shows its first three replies until opened. Deleting a first-level comment deletes its replies
  (the server does this); the app asks first.
- **Reports** go through one sheet for a post, a comment and an angler, with the server's fixed reasons
  (`REPORT_REASONS`) and an optional note. After a report the angler can be blocked in the same step.
- **Blocks** work both ways and are decided by the server. After a block or an unblock the app refetches every
  posts, people and messages query (`refreshAfterBlock`), which also keeps Settings > Blocked people current.
- **Video** plays with `expo-video` (a native module with a config plugin; part of Expo Go for SDK 58) and the
  system's controls. The MP4 is fetched by the system player with the session cookie from the platform's cookie
  store; this has been tried on the web build only, so check it on an iPhone and on Android before release.
- **Photos full screen**: pinch to zoom works on iOS (a zooming `ScrollView`). Android and the web show the photo
  without the pinch; give `MediaViewer` a pinch gesture (react-native-gesture-handler) when the app ships for Android.
- **Menus** (`showMenu`): the system action sheet on iOS, a dialog on Android. Android's dialog shows three buttons
  at most, so the menu of my own post (four actions) needs a sheet of its own before the app ships for Android.
- **Not in this round**: phone push for likes and comments, @mentions, photos in comments, sharing a post to a
  friend in a message, a recommended or hot feed, topic pages, drafts, the list of who liked a post, an admin page
  for reports in the app, post translation.

## Decision (2026-12-27): Discord notices, security checks, crash reports

Jimmy asked for the monitoring Circle has. This is the app's side; the server's stack is in `fishing-copilot-v2`
under `monitoring/`. How to switch each piece on: `docs/monitoring.md`.

- **Discord**: a pull request opened or merged, and a failed CI or Security run, post to one channel through the
  repository secret `DISCORD_WEBHOOK_URL`. One reusable workflow (`notify-failure.yml`) writes the failure message.
- **Security workflow**: TruffleHog for committed keys and an audit of the packages the app ships, on every pull
  request and daily. The audit goes through `scripts/audit-prod.mjs` because `npm audit` cannot accept a single
  advisory: two domutils advisories (under react-native-svg, reached only by `SvgCss`, which the app does not use)
  have no fix that fits and would have kept the check red from the first day.
- **Semgrep** is not added: its rule sets could not be downloaded where this was built, so the code was never seen
  to pass. Add it after a clean run.
- **Crash reports** use `@sentry/react-native` (a native module; part of Expo Go for SDK 58, where it reports
  JavaScript errors only). Off unless the build has `EXPO_PUBLIC_SENTRY_DSN`. A report carries the error and the app,
  system and device model, and nothing about the person: no account, request, typed text, location, screenshot or
  trail of actions, and a failed server call is not sent. The privacy policy in the app gained a sentence about it.
- **No Sentry config plugin yet**: it uploads source maps during a native build and needs an auth token there. Add
  it at the first EAS build.

### Changed on 2026-12-30, after the review of all app pull requests

Four things the entry above got wrong or left open, found by reading the Sentry library (8.28.1) and React Native
0.88 themselves:

- **JavaScript errors only, in every build.** Sentry's native half is off (`enableNative: false`). It sends native
  crash reports and session counts on its own, and the library leaves `beforeSend` out when it starts the native
  side, so none of that would pass `scrubReport`. A crash in native code is therefore not reported. The price:
  outside Expo Go a report has no system version or device model. Turning the native half on needs the same list
  of allowed fields on the native side first.
- **A list of allowed fields, not a list of removed ones.** `scrubReport` builds what is sent from named fields.
  The earlier version deleted known fields, so a field a later Sentry version added would have gone out unseen.
  The test runs the real library with only the network replaced and compares the report that leaves the phone.
- **No `tracesSampleRate`, not even 0.** The library turns tracing on for any number there, and tracing puts
  Sentry's headers on every request the app makes. The settings have no such key, `tracePropagationTargets` is
  empty, and the test fails if tracing comes back.
- **A screen that fails to draw is caught, reported and shows a retry screen.** The earlier entry said such an
  error was already reported; it was not. React Native 0.88 hands it straight to its own exception manager, past
  the global handler Sentry listens on. `Sentry.ErrorBoundary` now wraps the app in the root layout. This also
  changes what the person sees with no Sentry address at all: "Something went wrong" and a retry button in place
  of the app closing.

Also changed then: crash reports start when `error-reports.ts` is first imported, and the root layout imports it
before anything else, so an error while the other modules load (i18n reads storage as it loads) is reported. The
secret scan also fails for a key it could not check, runs to the end for every push to `main`, and pins the
scanner's image. An accepted advisory is accepted only under the chain of packages it was judged under.

### Changed on 2027-01-01: one Discord channel per kind of notice

Jimmy asked why the Echo.AI server had no channels like Circle's. Notices no longer share `#常规`:

- `#github-action`: this repository's pull request and failure notices. The "GitHub Actions" webhook was moved
  there in Discord; its address did not change, so the secret `DISCORD_WEBHOOK_URL` was left alone.
- `#alertmanager` and `#uptime`: the server's alerts, one webhook each. The split is made in the server
  repository (`monitoring/alertmanager/alertmanager.yml`): what the check from outside finds goes to `#uptime`.
- `#sentry`: Sentry's own Discord integration posts there, for the app's project and the server's. Jimmy chose
  to connect it during the Sentry organization's 14-day trial (ends 2027-01-15). The integration is a paid-plan
  feature, so it may stop after that date; email notices stay either way.

### Added on 2027-01-01: a check of the server from outside, run by Sentry

The server cannot report its own power or network failure. The server repository's answer is a heartbeat to
healthchecks.io, which needs one more account. An uptime monitor in the Sentry organization we already have needs
none and is part of every plan. It does not notice the alerting itself dying; add the heartbeat when the server
carries real users.

A scheduled GitHub workflow was tried first (#11) and removed the same day: it was set to every 15 minutes, and in
the first 9 hours GitHub started it once. GitHub's documentation says that scheduled runs can be late or dropped. Do
not use a schedule here for anything that has to be on time; the daily security run is fine with being late.

## Decision (2026-12-31): fixes from the review of PRs 1 to 8

Jimmy asked for a review of every PR (2026-12-30) and then for every finding worth fixing to be fixed. What follows
is what a later change must keep; the list of findings is in the PR.

- **"Not now" is "location off".** The reminders guide's "Not now" writes the same device preference as the switch in
  Settings > Privacy (`chooseLocation`), so the rough location is not sent later just because location was allowed
  for the map. `sendLocation` reads the switch again after the phone was located, and tells the server to forget
  once more if the switch went off while the location was on its way. "Not now" also asks the server to forget
  (best effort): the account may have sent a location from another phone or before a reinstall, and the switch
  must not say off while the server still uses one. An angler who tapped "Not now" before this change still has
  the switch on: the app cannot tell that tap from a first run.
- **Someone else's post goes to Echo as facts only** (`postFacts`): the day, the measured size, and the method when it
  is one of the app's own (`METHODS`). The rig, the size as typed and a method of the author's own words are free
  text that would reach Echo as if I had written it; the title is cut to 80 characters. This narrows what a
  stranger can put into my message; the server should still read an attached post as quoted data.
- **Profile photos leave the phone as a redrawn JPEG** (`profilePhoto`, `expo-image-manipulator`, part of Expo Go):
  at most 800 px (picture) or 2000 px (cover) on the longest side. The system picker hands over an iPhone's HEIC
  original untouched, with where it was taken inside and several MB large; `quality` does not change that. Catch
  photos still go as picked (the post's time and place are read from them); whether the server strips the place
  from a stored catch photo was not checked in this review and should be before release.
- **The Nearby point is not cached.** It is a module variable in `src/services/queries.ts`; cached pages and their
  cursors hold no coordinates (cache `buster` 4 -> 5 throws the old ones away). After a restart the next page
  locates the phone again.
- **Sign-in, sign-out and account deletion clear the picture cache too** (`clearServerCache`), as the privacy policy
  says.
- **No "Photos" permission.** Photos are picked in the system picker, which needs none; Settings > Permissions lists
  location and camera only. Do not call `requestMediaLibraryPermissionsAsync` unless the app starts saving to the
  library.
- **One request per tap.** Anything that starts research, a plan, a paid picture or a post takes a lock in a ref
  before the request leaves (state is a render late for a second tap in the same frame): Echo, the spot page,
  `useStartPlan`, `RigExtras`, Log Catch.
- **Echo follows a job the server says is running** when it opens (`arrangeConversation(...).running`), like the spot
  page. If the server ever leaves a job "running" for good, both pages wait for it: end such jobs on the server.
- **A like is written into the cached lists that hold the post** (`likeChanged`) instead of loading the lists
  again: loading Nearby again would locate the phone on every like. The write does not make a list look freshly
  loaded (it keeps its age and its "load again" mark), and it is repeated after a load that was under way, which
  would otherwise end without it. Cards and the follow button take their state from their props again whenever
  those change.
- **Settings switches** (`settingMutation`): while another change to the same record is on its way an answer is not
  shown, and after the last one the record is read again. Each answer is the whole record, and two can come back
  in either order. A failed change steps back to what the server is known to hold (the record before the run of
  changes, then each answer), not to what the row showed before it.
- **Boats fill the garage's slots in order.** The server keeps one order, not a slot per boat, so the sheet opens on
  the first empty slot and offers no move that would do nothing. A new boat counts as added once it is made; a
  failed save of its place is not an error (a retry used to add a second boat).
- **The map's catches layer reads on to 100 posts** of the Everyone feed; Echo's attach sheet has "Load more". When
  the community outgrows that, the map needs its own request for the area in view.
- **Fonts load beside the session check**, not before it; only the first screen waits for them.
- **Left as they are**, each for a later change of its own: Android's dialog menu shows three actions (my own
  post's fourth, Delete, needs a sheet; see 2026-12-25); alerts do nothing in the browser build (sign out there
  has no confirm); video on Android is untried; Messages, History and the spot page keep server data in page state
  (the chat got a guard against a poll undoing a send, not the move to TanStack Query); Android's reverse geocoder
  may need the location permission for a pin dropped by hand; on an iPhone a sheet or a fish card opened while
  the garage or the pond is held sideways still opens upright (letting the modal follow the window's shape was
  tried and taken back: the card is sized from the width alone, so its close button left the screen, and a modal
  that allows a turn the screen lock does not can crash on iOS; it needs a phone to get right).
