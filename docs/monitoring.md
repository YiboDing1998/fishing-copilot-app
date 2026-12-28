# Monitoring

What tells the team that something is wrong with the app, and how each piece is switched on. The server's side
(Prometheus, Alertmanager, uptime probes, its own Sentry) lives in `fishing-copilot-v2` under `monitoring/`.

| What happened | Where it shows | Set up by |
| --- | --- | --- |
| A pull request was opened or merged | Discord | `.github/workflows/pr-notify.yml` |
| CI failed (typecheck, lint, tests) | Discord | `notify` job in `.github/workflows/ci.yml` |
| A live key was committed, or a shipped package has a high or critical advisory | Discord, and the check on the pull request is red | `.github/workflows/security.yml` |
| The app crashed on someone's phone | Sentry | `src/services/error-reports.ts` |

## Discord

All notices go to one channel through one webhook, kept in the repository secret `DISCORD_WEBHOOK_URL`
(Settings > Secrets and variables > Actions). The webhook is the one named "GitHub Actions" in the Echo.AI server
(channel settings > Integrations > Webhooks).

- The address is a password for posting to the channel. It belongs in the secret and nowhere else: not in a file, a
  commit, an issue or a chat. If it leaks, delete the webhook in Discord, make a new one and replace the secret.
- With no secret the notify steps skip themselves and nothing fails. A pull request from a fork never gets the
  secret, so it sends no notice.
- "Failed" messages are written by one reusable workflow, `.github/workflows/notify-failure.yml`. A new workflow
  that should report failures calls it as its last job; the file's header shows how.

## Security checks

`security.yml` runs on every pull request, on a push to `main`, and once a day.

- **Secret scan** (TruffleHog): fails only for a key it has checked and found live.
- **Dependency audit** (`node scripts/audit-prod.mjs`): fails when a package the app ships has a high or critical
  advisory. An advisory with no usable fix that cannot reach the app is accepted by its id in that script, with the
  reason and what removes it. Prefer upgrading; accept one only after reading how the package is used here.

Not there yet: Semgrep (Circle has it). Its rule sets could not be downloaded where this was built, so nobody has
seen whether the code passes. Add `semgrep.yml` once a run on this code is clean.

A schedule and a push trigger only run from the default branch. While day-to-day work merges into another branch,
the pull request checks and notices work, but the daily run does not start until these files are on `main`.

## Crash reports (Sentry)

Off by default. A build sends reports only when it was made with `EXPO_PUBLIC_SENTRY_DSN` set (see `.env.example`;
for a store build, set it in the EAS environment). The address comes from the Sentry project: Settings > Client
Keys (DSN). It is not a secret, since every copy of the app contains it, but it still does not belong in git.

- Sent: JavaScript errors nothing caught, with the app version, the system version and the device model. Reports
  from a development build are marked `development`.
- Never sent: who is signed in, cookies, requests, typed text, location, screenshots, or the trail of actions
  before the error. `scrubReport` cuts these off and a test holds it to that. A failed server call is not sent
  either. The privacy policy in the app (Settings > About) says that error reports go to Sentry: keep the two in step.
- In the Sentry project, also turn on Security & Privacy > "Prevent Storing of IP Addresses".
- To get notices in Discord, connect Sentry's own Discord integration to the same server (Sentry > Settings >
  Integrations > Discord) and add an alert rule for new issues.

Left for the first store build: the Sentry config plugin and source map upload (needs an auth token at build time),
and native crash reports, which Expo Go cannot send. Until then a production stack trace shows bundled code.
