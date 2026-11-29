// ForgeFit 1.x stored exercises by numeric id (db/migration/V2__exercise_catalog.sql). 2.0 uses slugs.
export const LEGACY_EXERCISES = {
  1: 'barbell-bench-press', 2: 'incline-dumbbell-press', 3: 'cable-fly', 4: 'push-up',
  5: 'lat-pulldown', 6: 'barbell-row', 7: 'seated-cable-row', 8: 'pull-up',
  9: 'back-squat', 10: 'romanian-deadlift', 11: 'leg-press', 12: 'leg-curl',
  13: 'walking-lunge', 14: 'calf-raise', 15: 'overhead-press', 16: 'lateral-raise',
  17: 'face-pull', 18: 'dumbbell-curl', 19: 'triceps-pushdown', 20: 'hammer-curl',
  21: 'deadlift', 22: 'goblet-squat', 23: 'cable-crunch', 24: 'hanging-knee-raise',
};
export const legacySlug = id => LEGACY_EXERCISES[id] ?? `legacy-${Number(id)}`;
