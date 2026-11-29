import { describe, it, expect } from 'vitest';
import { sessionSummary, periodStart, shiftPeriod, countsForBoards } from '../../src/domain/leaderboard.js';

describe('leaderboard summaries', () => {
  it('sends totals only', () => {
    const s = { id: 's1', date: '2026-11-26', durationMinutes: 50, name: 'Leg day', notes: 'private', sets: [{ exerciseId: 'squat', reps: 5, weightKg: 100 }, { exerciseId: 'squat', reps: 5, weightKg: 102.5 }], cardio: [{ activity: 'row', durationMinutes: 10 }] };
    expect(sessionSummary(s)).toEqual({ clientSessionId: 's1', day: '2026-11-26', volumeKg: 1012.5, sets: 2, durationMin: 50, cardioMin: 10 });
  });
  it('never sends sample data to a public board', () => {
    expect(countsForBoards({ id: 'x', date: '2026-11-26', durationMinutes: 40, sample: true })).toBe(false);
    expect(countsForBoards({ id: 'y', date: '2026-11-26', durationMinutes: 40 })).toBe(true);
  });
  it('never claims more cardio than the session lasted', () => {
    expect(sessionSummary({ id: 'c', date: '2026-11-26', durationMinutes: 20, cardio: [{ durationMinutes: 45 }] }).cardioMin).toBe(20);
  });
});

describe('board periods', () => {
  it('weeks start on Monday, months on the 1st', () => {
    expect(periodStart('volume-week', '2026-11-29')).toBe('2026-11-23');
    expect(periodStart('consistency', '2026-11-29')).toBe('2026-11-01');
  });
  it('steps back and forward across year ends', () => {
    expect(shiftPeriod('volume-week', '2026-11-23', -1)).toBe('2026-11-16');
    expect(shiftPeriod('consistency', '2026-01-01', -1)).toBe('2025-12-01');
    expect(shiftPeriod('consistency', '2026-12-01', 1)).toBe('2027-01-01');
  });
});
