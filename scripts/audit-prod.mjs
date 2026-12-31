// Fails when a package the app ships has a high or critical security advisory that is not accepted below.
// Run by .github/workflows/security.yml. Reads package-lock.json only, so it needs no `npm ci`.
//
// `npm audit --audit-level=high` alone cannot do this: it has no way to accept one advisory, so a single one without a
// fix would keep the check red and hide the next one.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Accepted advisories: id, and the one chain of packages through which the app may reach the package it is about.
// The reason an advisory is accepted holds for that chain only, so it stops being accepted the day any other shipped
// package depends on a link of the chain. Delete an entry once it prints as "no longer reported".
//
// domutils 3 gets slow on a hostile, deeply nested document. react-native-svg loads css-select (and with it domutils)
// only for SvgCss / inlineStyles, which the app does not use: every SvgXml here draws the app's own icon markup
// (FAMILY_GLYPHS), never markup from the server or a user. The fix is domutils 4.1, which is ESM-only and does not fit
// css-select 5. Goes away when react-native-svg moves to a css-select that takes domutils 4.1 or newer.
const SVG_CSS_ONLY = ['react-native-svg', 'css-select', 'domutils'];
const ACCEPTED = {
  'GHSA-42h4-gpjh-8xhf': SVG_CSS_ONLY,
  'GHSA-67qx-9g9r-35qr': SVG_CSS_ONLY,
};

const installed = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages;
const nameOf = (path) => path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length) || 'the app itself';

/** The install that `name` resolves to from the package at `from`, the way Node looks it up: nearest node_modules first. */
function resolvedFrom(from, name) {
  for (let dir = from; ; dir = dir.slice(0, Math.max(dir.lastIndexOf('/node_modules/'), 0))) {
    const candidate = `${dir && `${dir}/`}node_modules/${name}`;
    if (installed[candidate] || !dir) return installed[candidate] && candidate;
  }
}

/** The shipped packages that depend on the install at `target`. Packages only a developer's machine installs are left out. */
function dependents(target) {
  const name = nameOf(target);
  return Object.entries(installed)
    .filter(([, pkg]) => !pkg.dev)
    .filter(([, pkg]) => [pkg.dependencies, pkg.optionalDependencies, pkg.peerDependencies].some((wanted) => wanted && name in wanted))
    .filter(([path]) => resolvedFrom(path, name) === target)
    .map(([path]) => path);
}

/** Every way the installs at `targets` are reached that is not `chain`, as "package > package" strings. Empty: accepted. */
function otherWaysIn(chain, targets) {
  const strays = [];
  for (let link = chain.length - 1; link > 0; link -= 1) {
    const allowed = [];
    for (const target of targets) {
      if (nameOf(target) !== chain[link]) strays.push(nameOf(target));
      for (const parent of dependents(target)) {
        if (nameOf(parent) === chain[link - 1]) allowed.push(parent);
        else strays.push(`${nameOf(parent)} > ${nameOf(target)}`);
      }
    }
    targets = allowed;
  }
  return strays;
}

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
    // npm lists a developer-only copy of the package too; only the copies the app ships count.
    found.set(via.url.split('/').pop(), { ...via, installs: pkg.nodes.filter((path) => !installed[path]?.dev) });
  }
}

for (const id of Object.keys(ACCEPTED)) {
  if (!found.has(id)) console.log(`::warning::${id} is no longer reported: delete it from scripts/audit-prod.mjs`);
}
let open = 0;
for (const [id, via] of found) {
  const strays = id in ACCEPTED ? otherWaysIn(ACCEPTED[id], via.installs) : [];
  if (id in ACCEPTED && !strays.length) continue;
  open += 1;
  const why = strays.length ? ` Accepted only under ${ACCEPTED[id].join(' > ')}, but also reached through: ${strays.join(', ')}.` : '';
  console.log(`::error::${via.severity} ${via.name}: ${via.title} (${id}) ${via.url}${why}`);
}
console.log(`${found.size} high or critical advisories in shipped packages, ${found.size - open} accepted, ${open} open.`);
process.exit(open ? 1 : 0);
