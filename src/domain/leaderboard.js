import { sessionVolume, mondayOf, addDays } from './stats.js';

// Boards and their periods. Periods are UTC calendar weeks (Monday start) and months; the day of a session is
// the calendar day it was logged on. Limits live on the server (supabase/migrations/*_leaderboard.sql).
export const BOARDS = ['volume-week', 'consistency', 'cardio-week'];
export const boardPeriod = board => (board === 'consistency' ? 'month' : 'week');
export const todayUtc = (now = new Date()) => now.toISOString().slice(0, 10);

export const periodStart = (board, day) => (boardPeriod(board) === 'month' ? `${day.slice(0, 8)}01` : mondayOf(day));

export function shiftPeriod(board, start, n) {
  if (boardPeriod(board) === 'week') return addDays(start, 7 * n);
  const [y, m] = start.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10);
}

// Only totals leave the device: never exercise names, notes or individual sets.
export function sessionSummary(session) {
  const duration = Math.round(Number(session.durationMinutes) || 0);
  const cardio = (session.cardio || []).reduce((sum, c) => sum + Number(c.durationMinutes || 0), 0);
  return {
    clientSessionId: String(session.id), day: session.date,
    volumeKg: Math.round(sessionVolume(session) * 10) / 10, sets: (session.sets || []).length,
    durationMin: duration, cardioMin: Math.min(Math.round(cardio), duration),
  };
}

// Sample sessions (the "Add sample data" button) are for exploring the app and never reach a public board.
export const countsForBoards = session => Boolean(session) && !session.sample;
