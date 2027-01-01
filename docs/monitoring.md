# Monitoring

What tells the team that something is wrong with the app, and how each piece is switched on. The server's side
(Prometheus, Alertmanager, uptime probes, its own Sentry) lives in `fishing-copilot-v2` under `monitoring/`.

| What happened | Where it shows | Set up by |
| --- | --- | --- |
| A pull request was opened or merged | Discord | `.github/workflows/pr-notify.yml` |
| CI failed (typecheck, lint, tests) | Discord | `notify` job in `.github/workflows/ci.yml` |
| A key was committed, or a shipped package has a high or critical advisory | Discord, and the check on the pull request is red | `.github/workflows/security.yml` |
| The app hit a JavaScript error on someone's phone | Sentry | `src/services/error-reports.ts` |
| The test server cannot be reached at all, machine or network included | Discord | `.github/workflows/server-check.yml` |

## Discord

This repository's notices go to the channel `#github-action` of the Echo.AI server through one webhook, kept in the
repository secret `DISCORD_WEBHOOK_URL` (Settings > Secrets and variables > Actions). The webhook is the one named
"GitHub Actions" (channel settings > Integrations > Webhooks). A webhook posts to the channel it is set to in
Discord, so moving it to another channel changes nothing here: the address stays the same.

The server's alerts use two more channels and a webhook of their own in each: `#alertmanager` (the server and the
monitoring stack) and `#uptime` (what the check from outside finds). `#sentry` gets Sentry's notices through
Sentry's own Discord integration, see below.

- The address is a password for posting to the channel. It belongs in the secret and nowhere else: not in a file, a
  commit, an issue or a chat. If it leaks, delete the webhook in Discord, make a new one and replace the secret.
- With no secret the notify steps skip themselves and nothing fails. A pull request from a fork never gets the
  secret, so it sends no notice.
- "Failed" messages are written by one reusable workflow, `.github/workflows/notify-failure.yml`. A new workflow
  that should report failures calls it as its last job; the file's header shows how.

## Security checks

`security.yml` runs on every pull request, on a push to `main`, and once a day.

- **Secret scan** (TruffleHog): fails for a key it has checked and found live, and for a key it could not check
  (the key's service was down or gave no clear answer), because that key may be live. A made-up key in a test is
  checked and turned down, so it passes. The workflow names the scanner's release twice, once for the action and
  once for the container image the action pulls: change both together.
- **Dependency audit** (`node scripts/audit-prod.mjs`): fails when a package the app ships has a high or critical
  advisory. An advisory with no usable fix that cannot reach the app is accepted in that script by its id together
  with the one chain of packages it was judged under, with the reason and what removes it. The day another shipped
  package starts to depend on a link of that chain, the advisory fails the check again and names the newcomer.
  Prefer upgrading; accept one only after reading how the package is used here.
- A push to `main` is scanned to the end even when the next push arrives; only a pull request's older run is
  cancelled by a newer one.

Not there yet: Semgrep (Circle has it). Its rule sets could not be downloaded where this was built, so nobody has
seen whether the code passes. Add `semgrep.yml` once a run on this code is clean.

A schedule and a push trigger only run from the default branch. While day-to-day work merges into another branch,
the pull request checks and notices work, but the daily run does not start until these files are on `main`.

## Server check from outside

`server-check.yml` asks the test server's `/api/health` from GitHub every 15 minutes. The server's own alerts leave
from the server, so they are silent when the whole machine is off or has no network; this check is for that case.
It posts to `#github-action` once when the server goes away and once when it answers again.

- The address is the repository secret `SERVER_HEALTH_URL` (the full address, ending in `/api/health`). It is a secret
  because this repository and its run logs are public. Without it every run is red: a check that quietly checks
  nothing would be worse than none. When the server moves, change the secret.
- One run tries eight times over 2 to 4 minutes, so a deploy is not news. With GitHub's own delays (a scheduled run
  can start late, and can be dropped when GitHub is busy), expect the message 15 to 40 minutes after the outage.
- When only the backend stops, `#alertmanager` says so within about 3 minutes and this check repeats it later. When
  this check speaks and `#alertmanager` is silent, the machine or its network is down.
- **Not covered**: Prometheus or Alertmanager dying while the backend is fine. Nothing says so then. The heartbeat
  described in the server repository (`monitoring/README.md`, healthchecks.io) closes that gap and needs an account.
- GitHub switches schedules off in a public repository after 60 days without activity. Actions > Server check shows
  a button to switch it on again.

## Crash reports (Sentry)

Off by default. A build sends reports only when it was made with `EXPO_PUBLIC_SENTRY_DSN` set (see `.env.example`;
for a store build, set it in the EAS environment). The address comes from the Sentry project: Settings > Client
Keys (DSN). It is not a secret, since every copy of the app contains it, but it still does not belong in git.

- Sent: JavaScript errors nothing caught, promise rejections nothing handled, and a screen that failed to draw.
  Each with the app version, and in Expo Go also the system version and the device model. Reports from a
  development build are marked `development`.
- A screen that fails to draw no longer closes the app: the boundary around the app in the root layout reports the
  error and shows "Something went wrong" with a retry button. This happens with or without a Sentry address.
- Never sent: who is signed in, cookies, requests, typed text, location, screenshots, or the trail of actions
  before the error. `scrubReport` builds every report from a list of allowed fields, so anything a later Sentry
  version adds stays on the phone until it is put on the list. The test runs the real Sentry library and compares
  what leaves the phone with that list, field by field. A failed server call is not sent either. The privacy
  policy in the app (Settings > About) says that error reports go to Sentry: keep the two in step.
- Not reported: a crash in native code, and how many sessions ended in a crash. Sentry's native half is switched
  off (`enableNative: false`), because what it sends on its own does not pass `scrubReport`: the library leaves
  `beforeSend` out when it starts the native side.
- No performance tracing, and no `tracesSampleRate` in the settings, not even 0: any number there turns tracing
  on, and tracing adds Sentry's headers to every request the app makes, the map and weather services included.
- In the Sentry project, also turn on Security & Privacy > "Prevent Storing of IP Addresses".
- Sentry tells you about a new error by email and in `#sentry`. The Discord half is Sentry's own integration
  (Sentry > Settings > Integrations > Discord), added as an action to the alert "Send a notification for high
  priority issues" of the project `fish-app`. It was connected on 2027-01-01, during the 14-day trial of the
  Sentry organization, which ends on 2027-01-15. The integration belongs to the Team plan and up
  (sentry.io/pricing, January 2027), and Sentry does not say whether an alert set up in a trial keeps posting on
  the free Developer plan. If `#sentry` goes quiet after that date, email still works; the ways back are a paid
  plan, or a small relay behind the project's "Webhooks (Legacy)".

Left for the first store build:

- The Sentry config plugin and source map upload (needs an auth token at build time). Until then a production
  stack trace shows bundled code.
- The system version and device model. Outside Expo Go only the native half knows them, so a store build's report
  has neither; React Native's `Platform` can supply the system version without it.
- Native crash reports. They need the native half on, and with it the same list of allowed fields on the native
  side (the native SDKs' own `beforeSend`), checked the way the JavaScript one is.
