import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { staticPage } from './scripts/static-pages.js';

// Writes sw.js with the exact list of built files, so the app shell works offline (the 1.x pattern, no Workbox).
function serviceWorker() {
  return {
    name: 'forgefit-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      this.emitFile({ type: 'asset', fileName: '404.html', source: staticPage('404') });
      this.emitFile({ type: 'asset', fileName: 'offline.html', source: staticPage('offline') });
      const files = Object.keys(bundle).filter(f => !f.endsWith('.map') && !f.startsWith('admin/'));
      const precache = ['./', './offline.html', './mascot/forgefit-mascot-256.png', ...files.filter(f => f !== '404.html').map(f => `./${f}`)];
      const version = createHash('sha256').update(precache.join('|')).digest('hex').slice(0, 12);
      const source = readFileSync('src/sw-template.js', 'utf8')
        .replace('__PRECACHE__', JSON.stringify(precache))
        .replace('__VERSION__', version);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  base: './',
  build: { target: 'es2020', assetsInlineLimit: 0, sourcemap: false },
  plugins: [serviceWorker()],
  server: { host: '127.0.0.1', port: 5173 },
});
