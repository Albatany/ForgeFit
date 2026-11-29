// Recovery guidance. Basis: ACSM guidance of about 48 hours before training the same muscle group hard again,
// scaled by how many hard sets it got. The set thresholds are ForgeFit's heuristic, documented as such in docs/science.md.
export const windowFor = hardSets => (hardSets >= 6 ? [48, 72] : hardSets >= 3 ? [36, 48] : [24, 36]);
const HOUR = 3600000;

// When a session has no exact end time, assume it ended at 18:00 local on its date.
const endOf = session => new Date(session.createdAt || session.startedAt || `${session.date}T18:00:00`);

export function recovery(sessions, now, lookup) {
  const recent = sessions.filter(s => now - endOf(s) <= 7 * 24 * HOUR && endOf(s) <= now);
  const load = new Map();
  for (const s of recent) {
    for (const set of s.sets || []) {
      const e = lookup(set.exerciseId);
      if (!e) continue;
      for (const [muscles, weight] of [[e.primary, 1], [e.secondary, 0.5]]) {
        for (const m of muscles) {
          const cur = load.get(m) || { muscle: m, sets: 0, last: 0, lastSession: null };
          // Only the latest session that hit the muscle sets its window; older ones have had time to recover.
          const t = endOf(s).getTime();
          if (t > cur.last) { cur.sets = 0; cur.last = t; cur.lastSession = s.id; }
          if (t === cur.last) cur.sets += weight;
          load.set(m, cur);
        }
      }
    }
  }
  const byMuscle = [...load.values()].map(m => {
    const [lo, hi] = windowFor(m.sets);
    const readyFrom = new Date(m.last + lo * HOUR), readyBy = new Date(m.last + hi * HOUR);
    return { muscle: m.muscle, sets: m.sets, lastTrainedAt: new Date(m.last).toISOString(), readyFrom: readyFrom.toISOString(), readyBy: readyBy.toISOString(), status: now >= readyFrom ? 'ready' : 'recovering' };
  }).sort((a, b) => a.readyFrom.localeCompare(b.readyFrom));
  const days = new Set(recent.map(s => s.date));
  return { byMuscle, overall: { trainingDays7: days.size, suggestRestDay: days.size >= 6 } };
}
