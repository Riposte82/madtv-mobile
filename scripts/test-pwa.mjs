// Execute the built worker with a local cache double. No ports, browser
// installation or network required. Browser coverage lives in e2e/release.spec.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root = new URL('../dist/', import.meta.url);
const scope = 'https://example.test/madtv-mobile/';
const read = (file) => readFileSync(new URL(file, root));
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => entry.name);
const manifest = JSON.parse(read('manifest.webmanifest'));
const worker = read('sw.js').toString();

test('Pages paths, Apple icon, manifest and approved payload', () => {
  const html = read('index.html').toString();
  for (const [, ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    assert.ok(ref.startsWith('./'), ref);
    assert.ok(read(ref).length);
  }
  assert.match(html, /apple-touch-icon/);
  assert.match(html, /viewport-fit=cover/);
  assert.doesNotMatch(html, /maximum-scale/);
  for (const ref of [manifest.id, manifest.start_url, manifest.scope]) {
    assert.equal(new URL(ref, scope).href, scope);
  }
  assert.equal(manifest.name, 'Broadcast Madness — TV Management Simulator');
  assert.equal(manifest.short_name, 'Broadcast Madness');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.orientation, 'any');
  for (const size of [180, 192, 512]) {
    const file = size === 180 ? 'apple-touch-icon.png' :
      manifest.icons.find((icon) => icon.sizes === size + 'x' + size).src;
    const png = read(file);
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
  assert.doesNotMatch(read('index.html').toString(), /generated|webp/i);
  assert.equal(files.length, 12);
  assert.match(read('NOTICE.txt').toString(), /GNU GENERAL PUBLIC LICENSE/);
  for (const file of files) {
    assert.match(file, /^(NOTICE\.txt|index\.html|index-[\w-]+\.(js|css)|PressStart2P-Regular-[\w-]+\.ttf|OFL-PressStart2P\.txt|sw\.js|manifest\.webmanifest|apple-touch-icon\.png|icon(-192|-512)\.png|icon\.svg)$/);
  }
});

function setup(fail = false) {
  const handlers = {};
  const data = new Map();
  const deleted = [];
  const old = 'senderhaus:' + scope + ':old';
  const caches = {
    async keys() { return [old, 'external', 'senderhaus:https://example.test/other/:v1']; },
    async delete(name) { deleted.push(name); },
    async open(name) {
      assert.match(name, /:([a-f0-9]{20})$/);
      return {
        async addAll(requests) {
          if (fail) throw new Error('incomplete install');
          for (const request of requests) {
            assert.ok(request.url.startsWith(scope));
            assert.equal(request.cache, 'reload');
            const local = request.url.slice(scope.length);
            data.set(request.url, read(local));
          }
        },
        async match(key) { return data.get(key); },
      };
    },
  };
  runInNewContext(worker, {
    self: {
      registration: { scope },
      addEventListener(name, callback) { handlers[name] = callback; },
      clients: { async claim() {} },
    },
    URL, Request, caches,
    fetch() { throw new Error('unexpected network fallback'); },
  });
  const send = (type, request) => {
    let result;
    const record = (promise) => { result = promise; };
    handlers[type]({ request, waitUntil: record, respondWith: record });
    return result;
  };
  return { send, data, deleted, old };
}

test('cached launch, offline assets and scope isolation', async () => {
  const { send, data, deleted, old } = setup();
  await send('install');
  assert.equal(data.size, files.length - 1);
  await send('activate');
  assert.deepEqual(deleted, [old]);
  for (const key of data.keys()) assert.equal(await send('fetch', new Request(key)), data.get(key));
  assert.deepEqual(await send('fetch', new Request(scope + '?from=home')), read('index.html'));
  assert.equal(send('fetch', new Request('https://example.test/other/index.html')), undefined);
  assert.equal(send('fetch', new Request(scope, { method: 'POST' })), undefined);
});

test('failed update rejects installation and leaves active caches intact', async () => {
  const { send, deleted } = setup(true);
  await assert.rejects(send('install'), /incomplete install/);
  assert.deepEqual(deleted, []);
});
