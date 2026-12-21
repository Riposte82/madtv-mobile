// Optional desktop handoff. Embed the already audited production bundles
// without changing the Pages artifact or adding a second gameplay entry point.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { join } from 'node:path';

const read = (file) => readFileSync(join('dist', file));
const data = (file, type) => 'data:' + type + ';base64,' + read(file).toString('base64');
const html = read('index.html').toString();
const script = html.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/);
const style = html.match(/<link rel="stylesheet" crossorigin href="([^"]+)">/);
assert.ok(script && style, 'Expected one module and stylesheet in dist');
const js = read(script[1]).toString();
assert.doesNotMatch(js, /<\/script/i);
const css = read(style[1]).toString().replace(/url\(\.\/([\w-]+\.ttf)\)/,
  (_, name) => 'url(' + data('assets/' + name, 'font/ttf') + ')');
assert.match(css, /url\(data:font\/ttf/);
const text = read('NOTICE.txt').toString();
assert.doesNotMatch(text, /<\/script/i);
const desktop = html
  .replace(/<link rel="manifest"[^>]+>/, '')
  .replace('./icon.svg', data('icon.svg', 'image/svg+xml'))
  .replace('./apple-touch-icon.png', data('apple-touch-icon.png', 'image/png'))
  .replace(style[0], () => '<style>' + css + '</style>')
  .replace(script[0], () =>
    '<script type="text/plain" id="desktop-notices">' + text + '</script>\n' +
    '<script type="module">' + js + '</script>');
assert.doesNotMatch(desktop, /<(?:link|script) [^>]*(?:href|src)="\.\//);
mkdirSync('artifacts/release', { recursive: true });
writeFileSync('artifacts/release/Broadcast-Madness.html', desktop);
console.log('Self-contained desktop edition written to artifacts/release/Broadcast-Madness.html');
