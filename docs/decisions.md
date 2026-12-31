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

## 2026-12-14 — The app follows the web app's design and features (owner)

- Owner: development continues in this repo; every screen the web app (fishing-copilot-v2 PWA) has must look and work
  the same here. The fish cards, gear wall and pond (this app's own) keep their design.
- Dark is the default look (the web app is dark only); light stays as a choice in Profile.
- Tabs, top bar, rows, switches, sheets (New plan, Following from the bottom; Plans from the left), Echo, the spot page
  and its Dashboard follow the web app's CSS values (shell.css, dashboard.css, style.css).
- React Native's Alert does nothing on the web preview: messages and choices go through `components/ui/dialog.tsx`.
- Text the server writes in English is shown in Chinese with the web app's own dictionary (`src/i18n/server-zh.ts`,
  generated from web/static/i18n.js).
- Notifications (2026-12-14): the server sends every push both as Web Push and through Expo's push service
  (fishing-copilot-v2 `copilot/push_expo.py`). On a phone the app registers its Expo push token; this needs the EAS
  project id (`eas init` writes `extra.eas.projectId`) and, on Android, a development build (Expo Go on Android has no
  remote notifications since SDK 53). The web preview uses Web Push with `public/sw.js`. Signing out takes the device
  off the account. `expo-notifications` is added with its config plugin (notification icon colour).
- One catch flow (2026-12-14, owner): Fish cards' "Log a catch" opens the app's Log a catch (/log, a Log Catch post);
  the server counts those posts on the cards (copilot/collection.py). The cards page's own catch sheet is removed.
  Photos are sent as JPEGs of at most 1600 px (`services/upload-file.ts`), as the web app does: full-size phone
  photos went over the server's 8 MB request limit.

## 2026-12-24 — Sources are not a choice; the server's sentences in Chinese (owner)

- Every research run and update reads every source, X included (owner 12/18 for the web app, 12/23 for this app). The
  Sources page, its row in Me and the ticks on the verdict card are removed; `services/api/plans.ts` sends the full list.
- `src/i18n/server-zh.ts` is generated by `npm run i18n:server -- <server repository>` from the web app's `i18n.js` and
  `i18n/*.js`. Server errors go through it once, in `services/api/client.ts`.
- The research step log (English, the server's own working) shows only to admins, as on the web app.
- A tapped reminder notification (`/#/today/r<id>`) opens Echo at that reminder's card.

## 2026-12-24 — A plan's content follows the web app's 12/15 to 12/21 changes; its look does not (owner)

- For now the app is an MVP for testing the server; its design is settled later with Yibo. So the plan's tabs take over
  what the web app says (rules open / closed / not confirmed, sources with nothing new / not read, why there is no rig,
  weather tips for the hours of the trip, wind-and-wave and river reminders), not its new cards, folds and tiles.
- A plan's English sentences are translated by the server once per plan and language (`features/plan/plan-text.ts`,
  `POST /api/jobs/<id>/translate`): the plan is shown as written until the translation is there.
- How rules were checked, why a source failed and what a run cost show to admins only.

## 2026-12-24 — The Map tab is the web app's Mapbox map in a web view (owner)

- Apple Maps (react-native-maps) cannot animate precipitation: every opacity change removes and adds all overlays. The
  owner tried the web app's map in a web view on an iPhone (56 to 60 frames a second) and chose it for the Map tab. A
  native Mapbox SDK does not run in Expo Go.
- `features/map/page.ts` writes the page and loads the web app's own map scripts from the server, so a change of the web
  map reaches the app without a release, and one that renames what the page uses (`FishingMap.page`, `focus`,
  `fcLastMap`, the layer ids `fc-mine`, `fc-mycatches`, `fc-catches`) breaks it.
- The page has no session (react-native-webview on iOS copies no cookies for a page given as HTML). The app makes its
  reads (`services/api/map.ts`, an allow list), gives it the followed spots and catches from the query cache, the
  phone's position, and catch photos as data: addresses, and keeps its layers in the phone's preferences.
- The map needs the network to open; before, the pins of the last visit showed on Apple Maps without it. It says so and
  offers a retry.
- Log a catch's pin map and the catch radar still use react-native-maps on the phone.

## Decision (2026-12-24): guest mode keeps one random number on the phone

- The server opens a guest account from the phone's own random number (`POST /api/guest`), so the app has to keep it
  between launches. It opens that account, so it is a credential: `services/device-id.ts` makes it with `expo-crypto` and
  keeps it in the system's secure storage (`expo-secure-store`). Both run in Expo Go. Signing up sends it too, so the
  allowance and everything the guest made carry over.
- A phone that was never used, or was a guest last, opens as a guest. After signing out or deleting the account, or when an
  account's session ends, the sign-in page shows, with a button to go on without an account.
- While the server's `GUEST_MODE` is off it answers 403 and the app shows the sign-in page without that button.
- The usage allowance is shown in Me and as an estimate where it is spent (New plan, a plan update). The server only
  counts for now.
- A refusal the server marks `signup_required` (a guest who posts publicly, comments, writes to someone, or has used up the
  allowance) opens one dialog with the way to sign up (`components/app/show-error.ts`). Signing up as a guest keeps the
  account, so the page underneath stays open with what was typed on it.

## Decision (2026-12-24): voice and pictures in Echo

- Speech is recorded with `expo-audio` (runs in Expo Go) and turned into text by our server, not on the phone: speech
  recognition on the phone needs a native build. The words go into the box to be checked; nothing is sent by itself.
- A picture is uploaded when it is picked and its id goes with the message. The ＋ of the composer now asks: take a photo,
  choose photos, or a new plan (what it opened before). Only Echo's own chat takes pictures for now, not a plan's page.

## Decision (2026-12-24): catches use the server's catch loop (server `docs/API_CATCH_LOOP.md`)

- "How you fished" is said or typed while logging, and sorted out by the server after saving; the angler corrects it on the
  catch's own page. It is private: it stays in the page's state and is never written to the phone's cache.
- A catch is tied to a trip only when the angler taps the trip.
- Not in the app yet: choosing gear from the gear wall for a catch, the pond question and the Fish Card (Yibo's pages).

## Decision (2026-12-24): the app looks like the web app (owner)

- Every page except the Fish Card, the pond and the gear wall follows the web app's design: its sizes, colors, wording and
  order of blocks. The web app is the reference; when a page changes there, change it here. Replaces "leave the overall look
  for later".
- Kept although the web app has none of it: the allowance (Me, New plan, plan update), "update parts" in the card on top of a
  plan, the microphone and pictures in Echo, "how you fished" when logging a catch, the collection tiles in Me, the theme row.
- Done the phone's way on purpose: menus and dates use the system's sheet and picker, a plan's tabs scroll sideways, a
  photo of another shape sits on a blurred copy of itself, and a plan's map opens the Map tab.
- Colors come from the theme, so the light theme still works; the web app is dark only.
- Shared parts the collection pages use too (`NavHeader`, `TextField`, `Chip`, `Button`) keep their look; the web app's look
  is an option (`NavHeader line`) or a part of its own (`FormInput`, `LimeButton`).

## Decision (2026-12-24): a sample in the "bait box" look (owner; branch `feat/bait-box-sample`)

- The look of theme 5 of the UI designer's pictures, on the pages as they are: same pages, order and features. It is a sample
  for trying the server with; the designer makes the final look. Pages in the old look stay on `feat/pwa-parity`.
- Later the same day the owner asked for all five themes of the pictures, to switch between on the phone: Me > Sample look.
  They are in `src/theme/skins.ts`, one object each (colors, weight of the big words, largest corner, what is behind a page);
  bait box is the first one shown. Choosing one starts the app again, because the pages' styles are made at start. The Fish
  Card, pond and gear pages keep their own look and the light/dark setting through `OwnLook` (`src/theme/provider.tsx`).
- Left out on purpose: the sonar picture of theme 3 and the hourly bars of the best time, because the server has no such data
  and they would look measured; the fonts, blur and changing time of day. `assets/sample-lake.webp` is cut from the designer's
  own picture and goes when the final look comes.
- The big answer on top of a plan follows the rules found (`answerOf` in `src/features/plan/labels.ts`), each with its own
  words and color in every theme: `go` only when the fish is confirmed open, `no` when closed, `unsure` when not confirmed. Do
  not use them for anything else that could read as "you may fish" or "you may not".
- The map keeps the web app's base map, layers and pins; only its buttons and cards are recolored (`LOOK` in
  `src/features/map/page.ts`).
- Every conversation with Echo takes pictures and speech, through one input (`src/features/echo/Composer.tsx`): Echo's home
  and the conversation of a plan or a spot. Echo answers what is in the picture; the plan itself does not change. The New plan
  form takes no pictures, because the server does not accept them with it.

## Decision (2026-12-25): "All" updates the rig too, and Echo shows its steps (owner)

- "All" in the card on top of a plan names all four parts to the server, so the rig and its picture are made again each time.
- While Echo answers, the app lists the steps the server reports (`echo.<key>` and `echo.<key>.done` events,
  `src/features/plan/chat-steps.ts`), each ticked only by its own end. No progress bar: nobody knows how long an answer takes.
  The words are in the language files.

## Decision (2026-12-25): every page with Echo's answers says that AI can make mistakes (owner)

- Owner: the app does not have to be right every time, so it must tell people to check the rules and anything important
  themselves. The Echo home shows one short line under the box (`chat.disclaimerShort`). A plan's page keeps the web app's
  longer one (`chat.disclaimer`) under its box, in sight on all five tabs; the Regulations tab and Identify a fish also have
  their own line.

## Decision (2026-12-25): the community and private messages stay closed in the first release (owner 2026-12-23)

- One switch, `COMMUNITY_OPEN` in `src/features/community/open.ts`; no code is removed. Closed: the Community tab shows my
  own posts and what comes later, Messages in Me says "coming soon", the Map's "Others' catches" layer has no pins and
  cannot be chosen, and there are no likes, comments, followers or sharing. An old link to someone else's post or page
  says "coming soon".
- Log a catch offers no sharing while it is closed: every new catch is saved as private, because the server shows a public
  one to other accounts (the web app) at once. A catch that is public already stays so and can be made private. The owner's
  12/23 plan (choose now, shown to others once the community opens) comes back together with a switch on the server.

## Decision (2026-12-27): Echo's home is calmer and opens at its last message (owner)

- No plan cards in a conversation: a plan is one line that opens its page (the link in Echo's words, else the line for what
  Echo did). Every plan is also in the Plans drawer.
- The thread opens at its last message without moving, stays there while an answer grows, and does not move once the user
  has scrolled up; a round button over the box goes back down.
- The followed spots are one line under Echo's name and open the Following sheet; what to ask next stands at the end of the
  thread, not over the box. Only the box and the line that AI can make mistakes stay in place at the bottom.

## Decision (2026-12-27): fish photos come from Wikipedia (owner)

- The server finds the photo; a tap opens the article, a tap on the credit the photo's own page. The author and the license
  are always shown. A photo that does not load is hidden with its caption.
- Later the same day (owner): several photos from the whole web (`pictures`), two in a row, each over the name of its site; a
  tap opens the page it is on. The single Wikipedia photo stays for when that search finds none.
- Open point before an Android release: Wikimedia may refuse clients that send no name of their own. The app sends nothing
  about itself today; what to send is the owner's choice.

## Decision (2026-12-27): toxins go with the weather and water, not with the rules (owner)

- The rules say only whether one may catch it. The server puts the toxin note among a spot's cautions, which the Conditions
  and Overview tabs show; "do not eat" is in red. `regulation.shellfish` still shows in Regulations where a state's own
  notice closes the harvest.
- A place that is shut itself (a pier, a park) reads "Place closed", not that the fish may not be caught.

## Decision (2026-12-27): an answer shows words, not marks (owner)

- `markdown-parse.ts` drops every mark it does not turn into something: asterisks without a partner, backticks, `>`, `---`; a
  Chinese dash reads as a comma. Old answers are shown the same way.
- A web link after a sentence is a source: only a small link mark, no name. A link inside a sentence keeps its words, with
  the mark after them. Links to the app's own pages (a plan) stay underlined words.
- Bold stays on a short label at the start of a line, and elsewhere only when an answer has one or two; more than that is
  shown as plain text. A line that is only a short bold text is a heading.

## Decision (2026-12-30): a trip is logged from where Echo asks about it, with or without a catch (owner)

- Owner's rule for Echo's after-trip question: a reply ends that trip's reminders and never writes a log by itself; Echo
  asks whether to log it, and the existing log form does the saving. So the form must be reachable for that trip after
  the card is gone, and nothing may say "saved" before the server saved it.
- `logFromPlan(conversation, trip)` opens the form for one outing. `trip.date` is the outing's day: the plan of that day
  fills the form, else the newest plan with the day kept. The after-trip card takes the day from its reminder key
  (`trip:<followed spot>:<day>:d<n>:after`); before, the newest plan's day was used, which is another trip once the
  conversation has a later plan.
- An answer whose state has `trip_response.log_draft` (`{conversation_id, water, date, state}`, optional `skunk`) shows
  "Log this trip" under it. The server sends it today only on the web branch under review (Phase 2C) and only for "caught";
  the app reads `skunk` already, so a draft for a day without a fish needs no further change here. Once a log of that
  conversation and day exists (`/api/posts/mine`), the button opens that log instead of a second form.
- The log form has "Caught fish / No catch" on its first step. No catch: the photo is optional and no fish is looked for
  on it, the fish that was fished for may be named, no hour and no size are sent, `skunk: true` (the server stores a count
  of 0). Editing a saved no-catch log keeps it one; before, saving the edit turned it into one fish.

## Decision (2026-12-30): one rule for which trip is meant (owner)

- An outing is a water on a day. A conversation can hold plans for several waters, also on one day, so `src/features/log/outing.ts`
  alone decides which plan or log is an outing's; the log form, "Logged" under Echo's receipt and the after-trip card all use it.
- The water and day the caller names stay. A plan or log of another water is never used for them. When several outings fit,
  the angler is asked; nothing is guessed.
- The after-trip card gets its water from the followed spot in its key (`/api/today` watches). Not followed any more: the day
  alone, so the angler is asked when that day has two waters.
- Not handled: a water saved under a name in another language is not recognized as the same, so the form is offered again.

## Decision (2026-12-30): an outing selected in Echo keeps its original plan

- On a V1.3 server the reminder's `text.trip` and the receipt's `trip_response.log_draft` carry
  `conversation_id` and `plan_job_id`. Use those for logging, reviewing and checking whether the trip is already
  logged. A missing or moved plan stops the action. Old cards may have only a water and day, so the angler
  chooses between matching plans. A legacy log with no plan ID can be opened for inspection.
- When Echo asks which reminder the answer was for, only the most recent unanswered choice can be tapped.
  The server receives the answer ID and the selected reminder ID, or null for Cancel. It owns the outcome.
  Reload the conversation and reminders after the request, including when the response was lost.
- A media attachment never moves a selected trip. The camera, album and video metadata can still supply details
  for a standalone catch. The angler can adjust the hour and pin on a selected trip. A new day or water needs
  a separate log. The same form keeps its client ID across retries.
- A link from a catch or review opens the selected plan in its own conversation. Text questions use
  `context_plan_job_id` there. Only an explicit review sends `plan_job_id` to research. An older plan cannot
  receive a photo or an unrelated new plan, so the angler can switch to the current conversation first.

## Decision (2026-12-31): a saved log of a plan can have its day and water corrected (owner)

- The V1.3 server lets an edit change the day, water or state of a log that belongs to a plan. It keeps the plan while
  they still fit it, drops the plan otherwise, and saves the log either way. The entry above ("A new day or water needs a
  separate log") now holds for a new log only.
- The edit form takes another day, leaves the water open, and says under the field that the log may no longer belong to
  its plan. A saved answer without the plan is a success: the saved log opens and a notice says it no longer belongs to
  its plan. An answer with a different plan, or a different day than the one sent, is still not confirmed.
- A new log from a plan is unchanged: its water is the plan's and the server must confirm the same plan.

## Decision (2026-12-31): a step the server gave up on shows the server's Retry (owner)

- Server V1.4 tries a failed writing step once more by itself; when that fails too the job comes back `failed` with
  `state.retry` (`message`, `label`, `token`) and, for an answer, what Echo had already done (`state.echo.done`). The app
  shows the message, those actions and the server's button in Echo and under a plan (`RetryPanel`, as the web page's
  `job_buttons.js`). The tap posts the token to `/api/jobs/<id>/retry`; the same job runs again and the page follows it.
  Nothing else retries: opening a page, a poll or a reload never sends a token, and the user's words are not sent again.
- A plan the server could not translate all of comes back from `/translate` with what it has and a `retry`. The notice
  shows over the plan; its button sends the token once and then asks as on opening. The sentences translated already
  stay on the page meanwhile. A plan waiting for the retry of its own step is not asked for its translation.
- A failed job without `state.retry` (older ones, other failures) reads as before. Not done: the web page's own notice
  when the translation request itself fails (no network); the app then shows the plan as written, as it did.
