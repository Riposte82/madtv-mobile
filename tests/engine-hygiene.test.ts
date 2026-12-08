import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ENGINE_DIR = join(process.cwd(), 'src', 'engine');

// The simulation engine must stay free of nondeterministic or host-bound APIs so
// it can run headless, offline and replayably.
const FORBIDDEN_PATTERNS: readonly { label: string; pattern: RegExp }[] = [
  { label: 'Math.random', pattern: /Math\.random/ },
  { label: 'Date.now', pattern: /Date\.now/ },
  { label: 'new Date', pattern: /new Date\s*\(/ },
  { label: 'setTimeout', pattern: /\bsetTimeout\b/ },
  { label: 'setInterval', pattern: /\bsetInterval\b/ },
  { label: 'require(', pattern: /\brequire\s*\(/ },
  { label: 'localStorage', pattern: /\blocalStorage\b/ },
  { label: 'document', pattern: /\bdocument\s*\./ },
  { label: 'window', pattern: /\bwindow\s*\./ },
  { label: 'react import', pattern: /from\s+['"]react['"]/ },
];

describe('engine hygiene', () => {
  it('engine sources avoid nondeterministic and host-bound APIs', () => {
    const files = readdirSync(ENGINE_DIR).filter((name) => name.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);
    const violations: string[] = [];
    for (const file of files) {
      const source = readFileSync(join(ENGINE_DIR, file), 'utf8');
      for (const { label, pattern } of FORBIDDEN_PATTERNS) {
        if (pattern.test(source)) {
          violations.push(`${file}: ${label}`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});