import { describe, it, expect } from 'vitest';
import { needsBackupReminder } from '../../src/domain/backup-reminder.js';

const s = (createdAt) => ({ createdAt });
describe('backup reminder', () => {
  const now = new Date('2026-11-29T12:00:00Z');
  it('asks after five sessions with no backup', () => {
    expect(needsBackupReminder({ lastBackupAt: null, sessions: [s('a'), s('b'), s('c'), s('d')], now })).toBe(false);
    expect(needsBackupReminder({ lastBackupAt: null, sessions: [s('a'), s('b'), s('c'), s('d'), s('e')], now })).toBe(true);
  });
  it('asks again after 30 days only if something new was logged', () => {
    expect(needsBackupReminder({ lastBackupAt: '2026-10-01T00:00:00Z', sessions: [s('2026-09-01T00:00:00Z')], now })).toBe(false);
    expect(needsBackupReminder({ lastBackupAt: '2026-10-01T00:00:00Z', sessions: [s('2026-10-05T00:00:00Z')], now })).toBe(true);
    expect(needsBackupReminder({ lastBackupAt: '2026-11-20T00:00:00Z', sessions: [s('2026-11-25T00:00:00Z')], now })).toBe(false);
  });
});
