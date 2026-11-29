import { describe, it, expect } from 'vitest';
import { sessionVolume, weeklyBuckets, activeWeekStreak, personalRecords, mondayOf, addDays } from '../../src/domain/stats.js';

const s = (date, sets, extra = {}) => ({ id: date + Math.random(), date, createdAt: date, durationMinutes: 40, sets, ...extra });
const set = (exerciseId, weightKg, reps) => ({ exerciseId, weightKg, reps });

describe('stats carried from 1.x', () => {
  it('volume is sum of weight x reps of completed sets', () => {
    expect(sessionVolume(s('2026-11-02', [set('a', 50, 8), set('a', 52.5, 6)]))).toBe(715);
    expect(sessionVolume(s('2026-11-02', []))).toBe(0);
  });

  it('mondayOf handles Sunday and Monday', () => {
    expect(mondayOf('2026-11-29')).toBe('2026-11-23'); // Sunday
    expect(mondayOf('2026-11-23')).toBe('2026-11-23');
    expect(addDays('2026-11-30', 7)).toBe('2026-12-07');
  });

  it('weekly buckets cover 8 weeks ending with the current week', () => {
    const buckets = weeklyBuckets([s('2026-11-24', [set('a', 10, 10)]), s('2026-10-05', [set('a', 10, 1)])], '2026-11-29');
    expect(buckets).toHaveLength(8);
    expect(buckets[7]).toMatchObject({ start: '2026-11-23', sessions: 1, volume: 100 });
    expect(buckets[0]).toMatchObject({ start: '2026-10-05', sessions: 1, volume: 10 });
  });

  it('streak skips unfinished current week', () => {
    const sessions = [s('2026-11-17', []), s('2026-11-10', []), s('2026-11-03', [])];
    expect(activeWeekStreak(sessions, '2026-11-29')).toBe(3);
    expect(activeWeekStreak([...sessions, s('2026-11-25', [])], '2026-11-29')).toBe(4);
    expect(activeWeekStreak([s('2026-11-03', [])], '2026-11-29')).toBe(0);
  });

  it('records prefer heavier then more reps and keep the first date reached', () => {
    const sessions = [
      s('2026-11-20', [set('bench', 60, 8)]),
      s('2026-11-10', [set('bench', 60, 8), set('squat', 100, 5)]),
      s('2026-11-01', [set('bench', 60, 6), set('squat', 100, 3)]),
    ];
    const prs = personalRecords(sessions);
    expect(prs.map(p => [p.exerciseId, p.weightKg, p.reps, p.date])).toEqual([
      ['squat', 100, 5, '2026-11-10'],
      ['bench', 60, 8, '2026-11-10'],
    ]);
  });
});
