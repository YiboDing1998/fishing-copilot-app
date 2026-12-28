// Fails when a package the app ships has a high or critical security advisory that is not accepted below.
// Run by .github/workflows/security.yml. Reads package-lock.json only, so it needs no `npm ci`.
//
// `npm audit --audit-level=high` alone cannot do this: it has no way to accept one advisory, so a single one without a
// fix would keep the check red and hide the next one.
import { spawnSync } from 'node:child_process';

// Accepted advisories: id, why it does not reach the app, and what lets the entry go. Delete an entry once it prints
// as "no longer reported".
const ACCEPTED = {
  // domutils 3 (react-native-svg > css-select) gets slow on a hostile, deeply nested document. react-native-svg loads
  // css-select only for SvgCss / inlineStyles, which the app does not use: every SvgXml here draws the app's own icon
  // markup (FAMILY_GLYPHS), never markup from the server or a user. The fix is domutils 4.1, which is ESM-only and does
  // not fit css-select 5. Goes away when react-native-svg moves to a css-select that takes domutils 4.1 or newer.
  'GHSA-42h4-gpjh-8xhf': 'domutils under react-native-svg, SvgCss only',
  'GHSA-67qx-9g9r-35qr': 'domutils under react-native-svg, SvgCss only',
};

const run = spawnSync('npm', ['audit', '--omit=dev', '--json'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const report = JSON.parse(run.stdout);
if (!report.vulnerabilities) {
  // npm could not get an answer (registry down, no lock file). Not the same as "nothing found".
  console.error(run.stdout, run.stderr);
  process.exit(2);
}

const found = new Map();
for (const pkg of Object.values(report.vulnerabilities)) {
  for (const via of pkg.via) {
    // A string names another package in this list; the advisory itself is the object under that package.
    if (typeof via === 'string' || !['high', 'critical'].includes(via.severity)) continue;
    found.set(via.url.split('/').pop(), via);
  }
}

for (const id of Object.keys(ACCEPTED)) {
  if (!found.has(id)) console.log(`::warning::${id} is no longer reported: delete it from scripts/audit-prod.mjs`);
}
const open = [...found].filter(([id]) => !(id in ACCEPTED));
for (const [id, via] of open) console.log(`::error::${via.severity} ${via.name}: ${via.title} (${id}) ${via.url}`);
console.log(`${found.size} high or critical advisories in shipped packages, ${found.size - open.length} accepted, ${open.length} open.`);
process.exit(open.length ? 1 : 0);
