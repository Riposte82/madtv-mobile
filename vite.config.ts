import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Local artwork, notes and experiments in public/ must never enter a release.
const approved = [
  'manifest.webmanifest', 'icon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png',
  'assets/fonts/OFL-PressStart2P.txt',
];

export default defineConfig({
  base: './',
  plugins: [react(), {
    name: 'senderhaus-offline',
    apply: 'build',
    writeBundle({ dir }, bundle) {
      if (!dir) throw new Error('Missing output directory');
      for (const file of approved) {
        const output = join(dir, file);
        mkdirSync(dirname(output), { recursive: true });
        copyFileSync(join('public', file), output);
      }
      const notices = [
        'Broadcast Madness · GPL-3.0-or-later · https://github.com/Riposte82/madtv-mobile',
        readFileSync('LICENSE', 'utf8'),
        'React, React DOM, Scheduler',
        readFileSync('node_modules/react/LICENSE', 'utf8'),
        'Press Start 2P',
        readFileSync('public/assets/fonts/OFL-PressStart2P.txt', 'utf8'),
      ];
      writeFileSync(join(dir, 'NOTICE.txt'), notices.join('\n\n'));
      const files = [...Object.keys(bundle), ...approved, 'NOTICE.txt'].sort();
      const worker = readFileSync('public/sw.js', 'utf8');
      const hash = createHash('sha256').update(worker);
      for (const file of files) hash.update(file).update(readFileSync(join(dir, file)));
      const revision = hash.digest('hex').slice(0, 20);
      writeFileSync(join(dir, 'sw.js'),
        worker.replace('__REVISION__', revision).replace('/* FILES */ []', JSON.stringify(files)));
    },
  }],
  build: {
    copyPublicDir: false,
    target: ['es2022', 'safari15.4'],
    sourcemap: false,
    outDir: 'dist',
  },
  server: { host: '127.0.0.1', port: 5173 },
});
