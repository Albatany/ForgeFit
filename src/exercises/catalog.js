import { getLocale, t } from '../i18n/index.js';

// The library (876 exercises) is a separate chunk, loaded once at boot and cached by the service worker.
let data = [], bySlug = new Map(), details = null;

export async function loadCatalog() {
  if (data.length) return;
  const mod = await import('./data/exercises.json');
  data = mod.default.exercises;
  bySlug = new Map(data.map(e => [e.slug, e]));
}
export async function loadDetails() {
  if (!details) details = (await import('./data/details.json')).default;
  return details;
}
export const getDetails = slug => details?.[slug] || null;

// Body-region groups for filter chips; muscles use the 17 canonical names from free-exercise-db.
export const MUSCLE_GROUPS = {
  chest: ['chest'], back: ['lats', 'middle back', 'lower back', 'traps'], shoulders: ['shoulders'],
  arms: ['biceps', 'triceps', 'forearms'], core: ['abdominals'],
  legs: ['quadriceps', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors'],
};
export const MUSCLES = ['abdominals', 'abductors', 'adductors', 'biceps', 'calves', 'chest', 'forearms', 'glutes', 'hamstrings', 'lats', 'lower back', 'middle back', 'neck', 'quadriceps', 'shoulders', 'traps', 'triceps'];

export const allExercises = () => data;
export const getExercise = slug => bySlug.get(slug);
export const localized = value => (value && typeof value === 'object' ? value[getLocale()] || value.en : value || '');

// Sets imported from 1.x keep their old name when the exercise no longer exists.
export function exerciseName(slug, fallback) {
  const e = bySlug.get(slug);
  return e ? localized(e.name) : fallback || t('exercise.unknown');
}
export const groupOf = exercise => Object.keys(MUSCLE_GROUPS).find(g => MUSCLE_GROUPS[g].includes(exercise.primary[0])) || 'other';
export const byMuscle = muscle => data.filter(e => e.primary.includes(muscle) || e.secondary.includes(muscle));
