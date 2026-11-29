import { describe, it, expect } from 'vitest';
import { RULES } from '../../src/domain/achievements/rules.js';
import { evaluate, metrics, creditedWeightProgress } from '../../src/domain/achievements/engine.js';

const ex = { 'back-squat': { primary: ['quadriceps'] }, 'barbell-bench-press': { primary: ['chest'] }, 'barbell-row': { primary: ['middle back', 'lats'] }, 'dumbbell-curl': { primary: ['biceps'] } };
const lookup = s => ex[s];
const day = (n) => { const d = new Date(Date.UTC(2026, 0, 5) + n * 86400000); return d.toISOString().slice(0, 10); };
const lift = (n, slug = 'back-squat', kg = 60, reps = 8) => ({ id: `s${n}-${slug}`, date: day(n), createdAt: `${day(n)}T18:00:00.000Z`, durationMinutes: 45, kind: 'strength', sets: [{ exerciseId: slug, weightKg: kg, reps }], cardio: [] });
const run = (n, km, minutes) => ({ id: `r${n}`, date: day(n), createdAt: `${day(n)}T07:00:00.000Z`, durationMinutes: minutes, kind: 'cardio', sets: [], cardio: [{ activity: 'run', distanceKm: km, durationMinutes: minutes }] });
const ctx = (over = {}) => ({ profile: { goal: 'general', weeklyGoal: 3, sex: 'male', birthYear: 1990, heightCm: 180, targetWeightKg: null }, sessions: [], weights: [], lookup, today: day(400), ...over });
const all = { plan: 'plus', personalAchievements: 'all' }, free = { plan: 'free', personalAchievements: 'basic' };

describe('achievement engine', () => {
  it('rules are data with ordered tiers and points', () => {
    for (const r of RULES) {
      expect(r.tiers.length).toBe(r.points.length);
      expect([...r.tiers].sort((a, b) => a - b)).toEqual(r.tiers);
    }
  });
  it('first session unlocks once, never twice', () => {
    const c = ctx({ sessions: [lift(0)] });
    const first = evaluate(RULES, c, new Set(), all);
    expect(first.newUnlocks.map(u => u.id)).toContain('first-session:0');
    const again = evaluate(RULES, c, new Set(first.newUnlocks.map(u => u.id)), all);
    expect(again.newUnlocks).toEqual([]);
  });
  it('recomputes everything from existing history (an imported 1.x log)', () => {
    const sessions = Array.from({ length: 12 }, (_, i) => lift(i * 2));
    const ids = evaluate(RULES, ctx({ sessions }), new Set(), all).newUnlocks.map(u => u.id);
    expect(ids).toEqual(expect.arrayContaining(['first-session:0', 'sessions:0']));
  });
  it('counts personal records only when a set beats the previous best', () => {
    const sessions = [lift(0, 'back-squat', 60, 8), lift(2, 'back-squat', 60, 8), lift(4, 'back-squat', 62.5, 5), lift(6, 'back-squat', 62.5, 6)];
    expect(metrics(ctx({ sessions })).personalRecords).toBe(2);
  });
  it('a week with training on all 7 days never counts toward consistency', () => {
    const sessions = Array.from({ length: 7 }, (_, i) => lift(i));
    expect(metrics(ctx({ sessions, profile: { ...ctx().profile, weeklyGoal: 7 } })).goalWeeksBest).toBe(0);
    expect(metrics(ctx({ sessions: sessions.slice(0, 6), profile: { ...ctx().profile, weeklyGoal: 7 } })).goalWeeksBest).toBe(1);
  });
  it('a comeback needs a gap of at least 21 days', () => {
    expect(metrics(ctx({ sessions: [lift(0), lift(20)] })).comebacks).toBe(0);
    expect(metrics(ctx({ sessions: [lift(0), lift(22)] })).comebacks).toBe(1);
  });
  it('weight loss faster than 1% of body weight a week is not rewarded beyond that pace', () => {
    // 100 kg to 90 kg in one week: only ~1 kg of progress is credited.
    const weights = [{ date: day(0), weightKg: 100 }, { date: day(7), weightKg: 90 }];
    const p = creditedWeightProgress(weights, 80, 'lose');
    expect(p).toBeCloseTo(1 / 20, 2);
    // 0.8 kg/week stays under 1% of body weight all the way from 100 to 80 kg.
    const steady = [{ date: day(0), weightKg: 100 }, ...Array.from({ length: 25 }, (_, i) => ({ date: day((i + 1) * 7), weightKg: 100 - 0.8 * (i + 1) }))];
    expect(creditedWeightProgress(steady, 80, 'lose')).toBeCloseTo(1, 2);
  });
  it('WHO activity weeks: vigorous minutes count double', () => {
    // 80 min running at ~10 km/h (vigorous) = 160 moderate-equivalent minutes.
    expect(metrics(ctx({ sessions: [run(0, 13.3, 80)] })).activeCardioWeeks).toBe(1);
    expect(metrics(ctx({ sessions: [run(0, 3, 40)] })).activeCardioWeeks).toBe(0);
  });
  it('Free unlocks global and some personal achievements; locked ones still show progress', () => {
    const sessions = Array.from({ length: 30 }, (_, i) => lift(i * 2, 'back-squat', 100, 10));
    const r = evaluate(RULES, ctx({ sessions }), new Set(), free);
    const vol = r.items.find(i => i.rule.id === 'volume');
    expect(vol.locked).toBe(true);
    expect(vol.value).toBeGreaterThan(0);
    expect(r.newUnlocks.some(u => u.ruleId === 'volume')).toBe(false);
    expect(evaluate(RULES, ctx({ sessions }), new Set(), all).newUnlocks.some(u => u.ruleId === 'volume')).toBe(true);
  });
  it('score adds the points of every unlocked tier', () => {
    const r = evaluate(RULES, ctx({ sessions: [lift(0)] }), new Set(), all);
    expect(r.score).toBe(r.newUnlocks.reduce((s, u) => s + u.points, 0));
  });
  it('personal goal rules only apply to matching goals', () => {
    const lose = evaluate(RULES, ctx({ profile: { ...ctx().profile, goal: 'lose', targetWeightKg: 75 }, weights: [{ date: day(0), weightKg: 80 }] }), new Set(), all);
    expect(lose.items.some(i => i.rule.id === 'weight-goal')).toBe(true);
    const strength = evaluate(RULES, ctx({ profile: { ...ctx().profile, goal: 'strength' } }), new Set(), all);
    expect(strength.items.some(i => i.rule.id === 'weight-goal')).toBe(false);
  });
});
