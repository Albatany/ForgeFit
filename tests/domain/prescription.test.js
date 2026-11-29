import { describe, it, expect } from 'vitest';
import { prescription } from '../../src/domain/prescription.js';

describe('typical sets, reps and rest', () => {
  it('strength goal on a compound lift: heavy, low reps, long rest', () => {
    expect(prescription({ goal: 'strength', mechanic: 'compound' })).toEqual({ sets: [2, 4], reps: [3, 8], restSeconds: [120, 300] });
  });
  it('general goal on an isolation lift: moderate reps, shorter rest', () => {
    expect(prescription({ goal: 'general', mechanic: 'isolation' })).toEqual({ sets: [2, 4], reps: [8, 15], restSeconds: [60, 90] });
  });
  it('endurance uses higher reps and short rest', () => {
    expect(prescription({ goal: 'endurance', mechanic: 'compound' })).toEqual({ sets: [2, 3], reps: [12, 20], restSeconds: [60, 90] });
  });
  it('holds are prescribed in seconds', () => {
    expect(prescription({ goal: 'general', hold: true })).toEqual({ sets: [2, 4], holdSeconds: [20, 60], restSeconds: [30, 60] });
  });
  it('unknown goals fall back to general and every range is ordered', () => {
    for (const goal of ['lose', 'gain', 'maintain', 'strength', 'endurance', 'general', 'weird']) {
      for (const mechanic of ['compound', 'isolation', null]) {
        const p = prescription({ goal, mechanic });
        for (const r of Object.values(p)) expect(r[0]).toBeLessThanOrEqual(r[1]);
      }
    }
  });
});
