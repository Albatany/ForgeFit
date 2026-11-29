import { describe, it, expect } from 'vitest';
import { samplePlans, sampleSessions, sampleWeights } from '../../src/domain/sample.js';

describe('sample data', () => {
  it('matches the 1.x sample shape', () => {
    const plans = samplePlans({ push: 'Push', pull: 'Pull', legs: 'Legs' });
    const sessions = sampleSessions(plans, '2026-11-29', 'Sample session');
    expect(plans).toHaveLength(3);
    expect(sessions).toHaveLength(20);
    expect(sessions[0].date).toBe('2026-10-14');
    expect(sessions[19].date).toBe('2026-11-21');
    expect(sessions[0].sets[0]).toEqual({ exerciseId: 'barbell-bench-press', reps: 8, weightKg: 30 });
    expect(sampleWeights('2026-11-29').map(w => w.weightKg)).toEqual([78.4, 78.05, 77.7, 77.35, 77, 76.65, 76.3, 75.95]);
  });
});
