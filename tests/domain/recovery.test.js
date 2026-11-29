import { describe, it, expect } from 'vitest';
import { recovery, windowFor } from '../../src/domain/recovery.js';

const ex = { 'back-squat': { primary: ['quadriceps'], secondary: ['glutes', 'adductors', 'calves'] }, 'dumbbell-curl': { primary: ['biceps'], secondary: ['forearms'] } };
const lookup = slug => ex[slug];
const at = iso => new Date(iso);
const s = (end, sets, extra = {}) => ({ id: end, date: end.slice(0, 10), createdAt: end, durationMinutes: 50, sets, kind: 'strength', ...extra });
const sets = (slug, n) => Array.from({ length: n }, () => ({ exerciseId: slug, reps: 8, weightKg: 60 }));

describe('recovery windows', () => {
  it('more hard sets for a muscle means a longer window', () => {
    expect(windowFor(8)).toEqual([48, 72]);
    expect(windowFor(4)).toEqual([36, 48]);
    expect(windowFor(1)).toEqual([24, 36]);
  });
  it('a heavy squat day leaves quads recovering for 48-72 h and secondary muscles count half', () => {
    const r = recovery([s('2026-11-28T18:00:00.000Z', sets('back-squat', 8))], at('2026-11-29T18:00:00.000Z'), lookup);
    const quads = r.byMuscle.find(m => m.muscle === 'quadriceps');
    expect(quads).toMatchObject({ sets: 8, status: 'recovering', readyFrom: '2026-11-30T18:00:00.000Z', readyBy: '2026-12-01T18:00:00.000Z' });
    expect(r.byMuscle.find(m => m.muscle === 'glutes').sets).toBe(4);
  });
  it('muscles become ready once the window has passed', () => {
    const r = recovery([s('2026-11-25T18:00:00.000Z', sets('dumbbell-curl', 3))], at('2026-11-29T18:00:00.000Z'), lookup);
    expect(r.byMuscle.find(m => m.muscle === 'biceps').status).toBe('ready');
  });
  it('training six of the last seven days suggests a full rest day', () => {
    const many = [1, 2, 3, 4, 5, 6].map(d => s(`2026-11-${String(22 + d).padStart(2, '0')}T18:00:00.000Z`, sets('dumbbell-curl', 2)));
    expect(recovery(many, at('2026-11-29T08:00:00.000Z'), lookup).overall.suggestRestDay).toBe(true);
    expect(recovery(many.slice(0, 3), at('2026-11-29T08:00:00.000Z'), lookup).overall.suggestRestDay).toBe(false);
  });
  it('cardio-only sessions do not load muscles but count as training days', () => {
    const r = recovery([s('2026-11-29T07:00:00.000Z', [], { kind: 'cardio', cardio: [{ activity: 'run', durationMinutes: 30 }] })], at('2026-11-29T08:00:00.000Z'), lookup);
    expect(r.byMuscle).toEqual([]);
    expect(r.overall.trainingDays7).toBe(1);
  });
});
