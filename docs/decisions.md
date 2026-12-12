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
