// Downloads the open exercise dataset at a pinned commit. Run: node scripts/exercises/fetch-sources.mjs
// free-exercise-db (Unlicense): only factual fields are used (name, muscles, equipment, level, category, mechanic).
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const FEDB_COMMIT = 'f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5';
const url = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${FEDB_COMMIT}/dist/exercises.json`;
const out = new URL('./.cache/free-exercise-db.json', import.meta.url);

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  mkdirSync(new URL('./.cache/', import.meta.url), { recursive: true });
  if (existsSync(out) && !process.argv.includes('--force')) { console.log('cached:', out.pathname); process.exit(0); }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  const text = await res.text();
  JSON.parse(text);
  writeFileSync(out, text);
  console.log('saved', out.pathname, 'sha256', createHash('sha256').update(text).digest('hex'));
}
