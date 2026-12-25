// Writes src/features/settings/licenses.json: every package in package.json's dependencies (what ships in the app),
// with its licence and its page. Run `node scripts/licenses.mjs` after adding or removing a dependency;
// src/features/settings/licenses.spec.ts fails until it has been.
import { readFileSync, writeFileSync } from 'node:fs';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const page = (pkg) => {
  const repo = typeof pkg.repository === 'string' ? pkg.repository : (pkg.repository?.url ?? '');
  const github = repo.match(/github\.com[:/]([^/]+\/[^/.#]+)/);
  return github ? `https://github.com/${github[1]}` : (pkg.homepage ?? `https://www.npmjs.com/package/${pkg.name}`);
};

const names = Object.keys(read('../package.json').dependencies).sort();
const list = names.map((name) => {
  const pkg = read(`../node_modules/${name}/package.json`);
  return { name, license: pkg.license, url: page(pkg) };
});
writeFileSync(new URL('../src/features/settings/licenses.json', import.meta.url), `${JSON.stringify(list, null, 2)}\n`);
