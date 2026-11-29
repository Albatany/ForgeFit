import { describe, it, expect } from 'vitest';
import { solve, jointAngles, LIMITS } from '../../src/motion/rig.js';
import { PATTERNS, poseAt } from '../../src/motion/patterns.js';
import data from '../../src/exercises/data/exercises.json';

describe('rig', () => {
  it('standing neutral puts the hip over the ankle and the head on top', () => {
    const j = solve({ root: { type: 'feet', x: 0, y: 0 }, a: {} });
    expect(j.hip.x).toBeCloseTo(0); expect(j.hip.y).toBeLessThan(j.knee.y);
    expect(j.head.y).toBeLessThan(j.shoulder.y);
    const ang = jointAngles(j);
    expect(ang.knee).toBeCloseTo(0, 5); expect(ang.hip).toBeCloseTo(0, 5); expect(ang.elbow).toBeCloseTo(0, 5);
  });
  it('a 90 degree knee bend reads as 90', () => {
    const j = solve({ root: { type: 'feet', x: 0, y: 0 }, a: { shank: 0, thigh: -90 } });
    expect(jointAngles(j).knee).toBeCloseTo(90, 5);
  });
});

describe('movement patterns', () => {
  const sims = new Set(data.exercises.filter(e => e.sim).map(e => e.sim.pattern));
  it('every simulation used by an exercise exists', () => {
    expect([...sims].filter(p => !PATTERNS[p])).toEqual([]);
  });
  for (const [id, pattern] of Object.entries(PATTERNS)) {
    it(`${id}: keyframes stay inside joint limits`, () => {
      for (let t = 0; t <= 1.0001; t += 0.05) {
        const ang = jointAngles(solve(poseAt(pattern, t)));
        for (const [joint, [min, max]] of Object.entries(LIMITS)) {
          if (ang[joint] === undefined || pattern.skipLimits?.includes(joint)) continue;
          expect(ang[joint], `${id} ${joint} at t=${t.toFixed(2)}`).toBeGreaterThanOrEqual(min);
          expect(ang[joint], `${id} ${joint} at t=${t.toFixed(2)}`).toBeLessThanOrEqual(max);
        }
      }
    });
    it(`${id}: cyclic pattern ends where it starts`, () => {
      const a = poseAt(pattern, 0), b = poseAt(pattern, 1);
      for (const k of Object.keys(a.a)) expect(b.a[k], `${id} ${k}`).toBeCloseTo(a.a[k], 6);
    });
    if (pattern.balance) {
      it(`${id}: the load and trunk stay over the feet`, () => {
        for (let t = 0; t <= 1.0001; t += 0.05) {
          const j = solve(poseAt(pattern, t));
          const com = pattern.balance === 'hands' ? j.hand.x : (j.hip.x + j.shoulder.x) / 2;
          expect(com, `${id} t=${t.toFixed(2)}`).toBeGreaterThanOrEqual(j.heel.x - 4);
          expect(com, `${id} t=${t.toFixed(2)}`).toBeLessThanOrEqual(j.toe.x + 4);
        }
      });
    }
  }
});
