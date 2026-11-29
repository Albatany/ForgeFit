// Training dates are local calendar days stored as YYYY-MM-DD strings.
const toDate = day => new Date(`${day}T12:00:00Z`);
const toDay = date => date.toISOString().slice(0, 10);

export const addDays = (day, n) => { const d = toDate(day); d.setUTCDate(d.getUTCDate() + n); return toDay(d); };
export const mondayOf = day => addDays(day, -((toDate(day).getUTCDay() + 6) % 7));
export const todayLocal = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

export const sessionVolume = session => (session.sets || []).reduce((sum, x) => sum + Number(x.weightKg) * Number(x.reps), 0);

export function weeklyBuckets(sessions, today, weeks = 8) {
  const first = addDays(mondayOf(today), -7 * (weeks - 1));
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(first, i * 7), end = addDays(start, 7);
    const inWeek = sessions.filter(x => x.date >= start && x.date < end);
    return { start, sessions: inWeek.length, volume: inWeek.reduce((sum, x) => sum + sessionVolume(x), 0), minutes: inWeek.reduce((sum, x) => sum + Number(x.durationMinutes || 0), 0) };
  });
}

// Consecutive Monday-Sunday weeks with at least one session; an empty current week does not break it.
export function activeWeekStreak(sessions, today) {
  const weeks = new Set(sessions.map(x => mondayOf(x.date)));
  let cursor = mondayOf(today), count = 0;
  if (!weeks.has(cursor)) cursor = addDays(cursor, -7);
  while (weeks.has(cursor)) { count++; cursor = addDays(cursor, -7); }
  return count;
}

export function personalRecords(sessions) {
  const best = new Map();
  [...sessions].sort((a, b) => a.date.localeCompare(b.date)).forEach(x => (x.sets || []).forEach(set => {
    const old = best.get(set.exerciseId);
    const w = Number(set.weightKg);
    if (!old || w > old.weightKg || (w === old.weightKg && set.reps > old.reps))
      best.set(set.exerciseId, { exerciseId: set.exerciseId, weightKg: w, reps: Number(set.reps), date: x.date });
  }));
  return [...best.values()].sort((a, b) => b.weightKg - a.weightKg || b.reps - a.reps);
}
