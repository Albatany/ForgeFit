// Input bounds shared by forms and imports. Reps/weight/duration match 1.x so every 1.x record fits.
export const LIMITS = {
  reps: [1, 100], weightKg: [0, 1500], durationMinutes: [1, 600], bodyWeightKg: [20, 500],
  distanceKm: [0, 1000], weeklyGoal: [1, 7], heightCm: [100, 250], bodyFatPct: [3, 70],
  name: 80, notes: 1000, sets: 10, restSeconds: [0, 600], planExercises: 20, sessionSets: 200,
};
export const inRange = (value, [min, max]) => Number.isFinite(Number(value)) && Number(value) >= min && Number(value) <= max;
export const isDay = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`));
export const clipText = (value, max) => String(value ?? '').trim().slice(0, max);
