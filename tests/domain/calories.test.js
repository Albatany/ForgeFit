import { describe, it, expect } from 'vitest';
import { ageFrom, bmr, sessionKcal, cardioMet, CARDIO, dailyTargets, NEAT } from '../../src/domain/calories.js';

describe('BMR', () => {
  it('Mifflin-St Jeor matches hand calculation for a man and a woman', () => {
    // 10*80 + 6.25*180 - 5*30 + 5 = 1780 ; 10*60 + 6.25*165 - 5*30 - 161 = 1320.25
    expect(bmr({ sex: 'male', weightKg: 80, heightCm: 180, age: 30 })).toMatchObject({ kcal: 1780, formula: 'mifflin-st-jeor', range: [1602, 1958] });
    expect(bmr({ sex: 'female', weightKg: 60, heightCm: 165, age: 30 }).kcal).toBeCloseTo(1320.25, 2);
  });
  it('uses Katch-McArdle when body fat is known', () => {
    // LBM = 80 * 0.8 = 64 ; 370 + 21.6*64 = 1752.4
    expect(bmr({ sex: 'male', weightKg: 80, heightCm: 180, age: 30, bodyFatPct: 20 })).toMatchObject({ formula: 'katch-mcardle' });
    expect(bmr({ weightKg: 80, bodyFatPct: 20 }).kcal).toBeCloseTo(1752.4, 1);
  });
  it('without sex it averages the two constants and says so', () => {
    const r = bmr({ sex: null, weightKg: 70, heightCm: 170, age: 40 });
    expect(r.kcal).toBeCloseTo(700 + 1062.5 - 200 - 78, 5);
    expect(r.notes).toContain('sexUnknown');
  });
  it('lists what is missing instead of guessing', () => {
    expect(bmr({ sex: 'male', weightKg: 80 })).toMatchObject({ kcal: null, missing: ['heightCm', 'age'] });
  });
  it('age comes from the birth year', () => {
    expect(ageFrom(1996, '2026-11-29')).toBe(30);
    expect(ageFrom(null, '2026-11-29')).toBe(null);
  });
});

describe('session calories from METs (2024 Adult Compendium)', () => {
  it('strength sessions use the 3.5 to 5.0 MET range', () => {
    // 3.5*80*0.75 = 210 ; 5.0*80*0.75 = 300
    expect(sessionKcal({ kind: 'strength', durationMinutes: 45, sets: [{}] }, 80)).toMatchObject({ low: 210, high: 300, mets: [3.5, 5.0] });
  });
  it('running speed maps to the Compendium band around it', () => {
    // 6 mph = 9.66 km/h -> 9.3 MET band (12050) with neighbours 9.0 and 10.5
    expect(cardioMet({ activity: 'run', distanceKm: 9.66, durationMinutes: 60 })).toEqual([9.0, 10.5]);
  });
  it('effort-based activities use the effort entry and its neighbours', () => {
    expect(cardioMet({ activity: 'bike-stationary', effort: 'moderate', durationMinutes: 30 })).toEqual([5.0, 6.8]);
    expect(cardioMet({ activity: 'jump-rope', durationMinutes: 10 })).toEqual([11.0, 11.0]);
  });
  it('without body weight there is no estimate', () => {
    expect(sessionKcal({ kind: 'strength', durationMinutes: 45 }, null)).toBe(null);
  });
  it('every cardio activity names its Compendium codes', () => {
    for (const a of Object.values(CARDIO)) expect(a.codes.length).toBeGreaterThan(0);
  });
});

describe('daily targets', () => {
  const base = { sex: 'male', heightCm: 180, birthYear: 1996, activityLevel: 'moderate', goal: 'maintain' };
  it('maintenance = BMR x activity outside training + net exercise calories', () => {
    const r = dailyTargets({ ...base }, { weightKg: 80, sessionsToday: [], today: '2026-11-29' });
    expect(r.kcal.low).toBe(Math.round(1780 * NEAT.moderate[0]));
    expect(r.kcal.high).toBe(Math.round(1780 * NEAT.moderate[1]));
  });
  it('a training session raises the target by its net calories', () => {
    const rest = dailyTargets(base, { weightKg: 80, sessionsToday: [], today: '2026-11-29' });
    const trained = dailyTargets(base, { weightKg: 80, sessionsToday: [{ kind: 'strength', durationMinutes: 60, sets: [{}] }], today: '2026-11-29' });
    // net = (MET-1) * 80 * 1h -> 200 to 320
    expect(trained.kcal.low - rest.kcal.low).toBe(200);
    expect(trained.kcal.high - rest.kcal.high).toBe(320);
  });
  it('weight loss targets a deficit for 0.5-1% of body weight a week and never goes under the floor', () => {
    const r = dailyTargets({ ...base, goal: 'lose' }, { weightKg: 80, sessionsToday: [], today: '2026-11-29' });
    const maint = dailyTargets(base, { weightKg: 80, sessionsToday: [], today: '2026-11-29' });
    expect(r.kcal.high).toBeLessThan(maint.kcal.high);
    expect(r.kcal.low).toBeGreaterThanOrEqual(1500);
    const tiny = dailyTargets({ sex: 'female', heightCm: 150, birthYear: 1960, activityLevel: 'sedentary', goal: 'lose' }, { weightKg: 50, sessionsToday: [], today: '2026-11-29' });
    expect(tiny.kcal.low).toBeGreaterThanOrEqual(1200);
    expect(tiny.notes).toContain('floor');
  });
  it('weekly loss never exceeds about 0.9 kg (2 lb) whatever the body weight', () => {
    const r = dailyTargets({ ...base, goal: 'lose' }, { weightKg: 200, sessionsToday: [], today: '2026-11-29' });
    const maint = dailyTargets(base, { weightKg: 200, sessionsToday: [], today: '2026-11-29' });
    expect((maint.kcal.high - r.kcal.low) * 7 / 7700).toBeLessThanOrEqual(0.91 + 1e-9 + (maint.kcal.high - maint.kcal.low) * 7 / 7700);
  });
  it('under 18: no deficit or surplus, only maintenance and a note', () => {
    const r = dailyTargets({ ...base, birthYear: 2011, goal: 'lose' }, { weightKg: 60, sessionsToday: [], today: '2026-11-29' });
    expect(r.notes).toContain('under18');
    expect(r.goalApplied).toBe('maintain');
  });
  it('no deficit when BMI is already under 18.5', () => {
    const r = dailyTargets({ ...base, goal: 'lose' }, { weightKg: 55, sessionsToday: [], today: '2026-11-29' });
    expect(r.notes).toContain('lowBmi');
    expect(r.goalApplied).toBe('maintain');
  });
  it('protein, fat, carbs and fluids are ranges in sensible units', () => {
    const r = dailyTargets({ ...base, goal: 'strength' }, { weightKg: 80, sessionsToday: [{ kind: 'strength', durationMinutes: 60, sets: [{}] }], today: '2026-11-29' });
    expect(r.proteinG).toEqual({ low: 128, high: 176 });
    expect(r.fatG.low).toBe(Math.round((r.kcal.low * 0.2) / 9));
    expect(r.carbsG.low).toBeGreaterThan(0);
    expect(r.fluidL).toEqual({ low: 3, high: 3.5 });
  });
  it('missing data returns what is needed', () => {
    expect(dailyTargets({ goal: 'maintain' }, { weightKg: null, sessionsToday: [], today: '2026-11-29' })).toMatchObject({ kcal: null, missing: expect.arrayContaining(['weightKg']) });
  });
});
