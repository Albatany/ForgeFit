// Builds src/exercises/data/{exercises,details}.json from free-exercise-db facts + the curated core.
// Run: node scripts/exercises/fetch-sources.mjs && node scripts/exercises/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { CURATED } from './curated.js';
import { FEDB_COMMIT } from './fetch-sources.mjs';

export const MUSCLES = ['abdominals', 'abductors', 'adductors', 'biceps', 'calves', 'chest', 'forearms', 'glutes', 'hamstrings', 'lats', 'lower back', 'middle back', 'neck', 'quadriceps', 'shoulders', 'traps', 'triceps'];
const CATEGORY = { strength: 'strength', powerlifting: 'strength', 'olympic weightlifting': 'strength', strongman: 'strength', plyometrics: 'strength', cardio: 'cardio', stretching: 'mobility' };
const MECHANIC = { compound: 'compound', isolation: 'isolation' };
const LOAD_NOTES = JSON.parse(readFileSync(new URL('./legacy-load-notes.json', import.meta.url), 'utf8'));
const CHECKED = '2026-11-29';

export const slugify = s => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function build(fedb) {
  const byId = new Map(fedb.map(e => [e.id, e]));
  const used = new Set(CURATED.map(c => c.fedb));
  const exercises = [], details = {};
  for (const c of CURATED) {
    const f = byId.get(c.fedb);
    if (!f) throw new Error(`curated ${c.slug}: free-exercise-db id ${c.fedb} not found`);
    const sources = [
      { name: 'ExRx.net', url: `https://exrx.net/WeightExercises/${c.exrx}`, checked: CHECKED, covers: c.exrxMuscles ? 'execution' : 'muscles, execution' },
      ...(c.exrxMuscles ? [{ name: 'ExRx.net', url: `https://exrx.net/WeightExercises/${c.exrxMuscles}`, checked: CHECKED, covers: 'muscles' }] : []),
      { name: 'free-exercise-db', url: `https://github.com/yuhonas/free-exercise-db/blob/${FEDB_COMMIT}/exercises/${c.fedb}.json`, checked: CHECKED, covers: 'equipment, level, mechanic' },
    ];
    exercises.push({
      slug: c.slug, ...(c.legacyId ? { legacyId: c.legacyId } : {}), name: c.name, aliases: c.aliases || [],
      primary: c.primary, secondary: c.secondary, equipment: c.equipment, category: 'strength', level: c.level, mechanic: c.mechanic,
      status: 'verified', ...(c.hold ? { hold: true } : {}), ...(c.sim ? { sim: c.sim } : {}), ...(c.free ? { free: true } : {}),
      ...(LOAD_NOTES[c.slug] ? { loadNote: LOAD_NOTES[c.slug] } : {}),
    });
    details[c.slug] = { steps: c.steps, mistakes: c.mistakes, safety: c.safety, breathing: c.breathing, ...(c.caveat ? { caveat: c.caveat } : {}), sources };
  }
  const slugs = new Set(exercises.map(e => e.slug)), names = new Set(exercises.map(e => e.name.en.toLowerCase()));
  for (const f of fedb) {
    if (used.has(f.id)) continue;
    let slug = slugify(f.name);
    if (slugs.has(slug)) slug = `${slug}-${slugify(f.equipment || 'other')}`;
    if (slugs.has(slug) || names.has(f.name.toLowerCase())) continue; // duplicate in the source
    slugs.add(slug); names.add(f.name.toLowerCase());
    exercises.push({
      slug, name: { en: f.name }, aliases: [], primary: f.primaryMuscles, secondary: f.secondaryMuscles.filter(m => !f.primaryMuscles.includes(m)),
      equipment: f.equipment || 'other', category: CATEGORY[f.category] || 'strength', level: f.level, mechanic: MECHANIC[f.mechanic] || null,
      status: 'unverified', src: f.id,
    });
  }
  return { meta: { fedbCommit: FEDB_COMMIT, built: CHECKED, verified: CURATED.length, total: exercises.length }, exercises, details };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const fedb = JSON.parse(readFileSync(new URL('./.cache/free-exercise-db.json', import.meta.url), 'utf8'));
  const { meta, exercises, details } = build(fedb);
  writeFileSync('src/exercises/data/exercises.json', JSON.stringify({ meta, exercises }));
  writeFileSync('src/exercises/data/details.json', JSON.stringify(details));
  console.log(meta);
}
