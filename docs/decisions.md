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

Not ported yet (phase 2): posting and logging a catch (photo and video upload), fish ID, push notifications and
reminder settings, rig pictures, the newer condition cards. Post photos load from `/api/posts/photos/*`, which
needs the cookie: check on a phone that images load before release.
