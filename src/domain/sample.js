import { addDays } from './stats.js';
import { LEGACY_EXERCISES } from '../exercises/legacy-map.js';

const slugToLegacy = Object.fromEntries(Object.entries(LEGACY_EXERCISES).map(([id, slug]) => [slug, Number(id)]));
const tpl = (name, focus, rows) => ({ name, focus, notes: '', sample: true, exercises: rows.map(([exerciseId, sets, reps, restSeconds]) => ({ exerciseId, sets, reps, restSeconds })) });

// Same shape and numbers as the 1.x "Add sample data" button: 3 plans, 20 sessions over ~7 weeks, 8 weekly weigh-ins.
export function samplePlans(names) {
  return [
    tpl(names.push, 'Push', [['barbell-bench-press', 3, 8, 90], ['overhead-press', 3, 8, 90], ['lateral-raise', 3, 12, 60], ['triceps-pushdown', 3, 12, 60]]),
    tpl(names.pull, 'Pull', [['lat-pulldown', 3, 10, 90], ['barbell-row', 3, 8, 90], ['face-pull', 3, 12, 60], ['dumbbell-curl', 3, 12, 60]]),
    tpl(names.legs, 'Legs', [['back-squat', 3, 8, 120], ['romanian-deadlift', 3, 10, 90], ['leg-curl', 3, 12, 60], ['calf-raise', 3, 15, 60]]),
  ];
}

export function sampleSessions(plans, today, note) {
  return Array.from({ length: 20 }, (_, i) => {
    const plan = plans[i % 3];
    const sets = plan.exercises.flatMap(e => Array.from({ length: e.sets }, () => ({
      exerciseId: e.exerciseId, reps: e.reps, weightKg: 20 + (slugToLegacy[e.exerciseId] % 4) * 10 + Math.floor(i / 5) * 2.5,
    })));
    return { name: plan.name, date: addDays(today, -(46 - i * 2)), durationMinutes: 42 + (i % 6) * 3, notes: note, sets, cardio: [], kind: 'strength', sample: true };
  });
}

export const sampleWeights = today => Array.from({ length: 8 }, (_, i) => ({ date: addDays(today, -(49 - i * 7)), weightKg: Math.round((78.4 - i * 0.35) * 100) / 100 }));
