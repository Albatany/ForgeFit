// Builds the admin login and panel into admin-dist/ (never into dist/), one self-contained file each.
// api/admin-shell.js serves them only under the secret ADMIN_PATH; app.js only to a verified admin.
import { build } from 'vite';

for (const [i, name] of ['login', 'app'].entries()) {
  await build({
    configFile: false,
    logLevel: 'warn',
    publicDir: false,
    build: {
      outDir: 'admin-dist', emptyOutDir: i === 0, target: 'es2022', minify: true, sourcemap: false, assetsInlineLimit: 100_000,
      rollupOptions: { input: `admin/${name}.js`, preserveEntrySignatures: 'strict', output: { format: 'es', entryFileNames: `${name}.js`, codeSplitting: false } },
    },
  });
}
console.log('admin-dist: login.js, app.js');
