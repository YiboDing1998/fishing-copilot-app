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

## Decision (2026-12-12): tabs follow the deployed web app (Echo, Map, Community, Me)

The deployed web app (2.4.0) has these four tabs. Today's followed spots and History open from Echo. The map,
community feed and direct messages exist in that deployed build but not yet in the GitHub repo; until that code
is pushed, Map and Community are written against the FastAPI `/v1` contract (integration/dev) behind
`EXPO_PUBLIC_COMMUNITY_API_URL` and show "not connected" without it. Replace them with the deployed contract once
it is in the repo.
