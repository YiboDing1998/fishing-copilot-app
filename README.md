# Fishing Copilot app

React Native (Expo) client for [Fishing Copilot](https://github.com/LuyangG42/fishing-copilot-v2) 2.4.0. Four tabs:
Echo (the agent: briefings, plans, chat), Map (launches, spots, depth contours, NOAA chart, catches), Community
(nearby and national posts, comments, likes, follows, profiles, direct messages) and Me (profile, my posts,
messages, fish cards, gear wall, pond, settings). CN / EN, light and dark.

## Run

```bash
npm ci
cp .env.example .env   # set EXPO_PUBLIC_API_URL to the Flask server
npx expo start         # scan the QR code with Expo Go
```

The server is the Flask app in `LuyangG42/fishing-copilot-v2` (`python -m copilot.web` or its demo script). On a
phone, use your computer's LAN address, not `localhost`. Sign-in is the server's session cookie.

## Check

```bash
npm run ci   # typecheck, lint, Expo config, tests
```

Rules for working in this repo: [AGENTS.md](AGENTS.md). Decisions: [docs/decisions.md](docs/decisions.md).
