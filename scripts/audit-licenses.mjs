// Licence audit for `npm run audit:licenses`.
//
// Reads package-lock.json (lockfileVersion 3, which records a `license`
// expression per resolved package) so the audit works without installing
// anything, and checks every dependency licence expression against the
// project's public licence GPL-3.0-or-later:
//   - permissive licences (MIT/BSD/ISC/0BSD/Apache-2.0/...) are compatible,
//   - GPL-3.0 family licences are compatible,
//   - anything else (copyleft outside the GPL-3 family, unknown, missing)
//     fails the audit.
// Dual licences like "(MIT OR Apache-2.0)" pass when every alternative in
// the expression is on the allowed list.
//
// Per LICENSING.md the project keeps a separate commercial edition; this
// script only guards the public GPL edition. Findings for the commercial
// edition are tracked in LICENSES.md, not here.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const PROJECT_LICENSE = 'GPL-3.0-or-later';

// Licences compatible with distributing a GPL-3.0-or-later work:
const PERMISSIVE = new Set([
  'MIT',
  'ISC',
  '0BSD',
  'Unlicense',
  'CC0-1.0',
  'BSD-2-Clause',
  'BSD-3-Clause',
  'BSD',
  'Apache-2.0',
  'MPL-2.0',
  'Python-2.0',
]);
const GPL3_FAMILY = new Set([
  'GPL-3.0-only',
  'GPL-3.0-or-later',
]);

// Dev-only exceptions: never bundled into the distributed app, so their
// licence imposes no obligation on the public edition. Each exception must
// stay dev:true in the lockfile or the audit still fails.
// caniuse-lite: CC-BY-4.0 browser-data tables, transitive via browserslist
// -> vite/babel pipelines; build-time only.
const DEV_ONLY_EXCEPTIONS = new Map([
  ['caniuse-lite', ['CC-BY-4.0']],
]);

function allowedTerm(term) {
  return PERMISSIVE.has(term) || GPL3_FAMILY.has(term);
}

// Splits an SPDX expression on OR/AND; returns null when the expression is
// not parseable with this simple splitter (e.g. "+", WITH exceptions).
function allowedExpression(expression) {
  const trimmed = expression.trim();
  if (!trimmed) return false;
  if (/[+]/.test(trimmed) || /\bWITH\b/.test(trimmed)) return false;
  const parts = trimmed
    .replace(/[()]/g, ' ')
    .split(/\s+(?:OR|AND)\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return false;
  return parts.every(allowedTerm);
}

function licencesOf(entry) {
  const value = entry.license ?? entry.licenses;
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'string' ? item : item?.type)).filter(Boolean);
  }
  return [];
}

function main() {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8'));

  const failures = [];
  const summary = new Map();
  let audited = 0;

  if (pkg.license !== PROJECT_LICENSE) {
    failures.push(`project package.json licence "${pkg.license}" != ${PROJECT_LICENSE}`);
  }

  if (lock.lockfileVersion !== 3) {
    console.error(
      `package-lock.json lockfileVersion ${lock.lockfileVersion} has no reliable per-package licence data; ` +
        'expected lockfileVersion 3.',
    );
    process.exit(1);
  }

  for (const [path, entry] of Object.entries(lock.packages ?? {})) {
    if (path === '') continue; // the root project itself
    const name = entry.name ?? path.replace(/^node_modules\//, '');
    const kind = entry.dev ? 'dev' : 'runtime';
    const licences = licencesOf(entry);
    if (licences.length === 0) {
      failures.push(`${name} (${kind}): no licence field in lockfile`);
      continue;
    }
    const exceptions = kind === 'dev' ? DEV_ONLY_EXCEPTIONS.get(name) : undefined;
    const ok =
      licences.every(allowedExpression) ||
      (exceptions !== undefined && licences.every((licence) => exceptions.includes(licence)));
    for (const licence of licences) {
      summary.set(licence, (summary.get(licence) ?? 0) + 1);
    }
    audited += 1;
    if (!ok) {
      failures.push(`${name} (${kind}): incompatible or unknown licence [${licences.join(', ')}]`);
    }
  }

  console.log(`Licence audit against ${PROJECT_LICENSE}`);
  console.log(`Packages audited: ${audited}`);
  const sorted = [...summary.entries()].sort((a, b) => b[1] - a[1]);
  for (const [licence, count] of sorted) console.log(`  ${count} x ${licence}`);

  if (failures.length > 0) {
    console.error(`\nFAIL: ${failures.length} licence issue(s):`);
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }
  console.log('\nOK: all dependency licences are compatible with GPL-3.0-or-later.');
}

main();