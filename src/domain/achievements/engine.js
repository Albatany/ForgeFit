import { mondayOf, addDays, sessionVolume } from '../stats.js';
import { cardioMet } from '../calories.js';

const DAY = 86400000;
const toTime = d => Date.parse(`${d}T12:00:00Z`);
const sortByDate = list => [...list].sort((a, b) => a.date.localeCompare(b.date) || (a.createdAt || '').localeCompare(b.createdAt || ''));

// Longest run of consecutive Monday-based weeks satisfying `ok(weekSessions)`.
function longestWeekRun(sessions, ok) {
  const weeks = new Map();
  for (const s of sessions) { const w = mondayOf(s.date); if (!weeks.has(w)) weeks.set(w, []); weeks.get(w).push(s); }
  const good = [...weeks.keys()].filter(w => ok(weeks.get(w))).sort();
  let best = 0, run = 0, prev = null;
  for (const w of good) { run = prev && addDays(prev, 7) === w ? run + 1 : 1; best = Math.max(best, run); prev = w; }
  return best;
}

// Progress toward the target weight, crediting at most 1%/week of loss or 0.5%/week of gain (safe-rate caps).
export function creditedWeightProgress(weights, target, goal) {
  const list = sortByDate(weights);
  if (list.length < 1 || !target) return 0;
  const start = list[0].weightKg, total = Math.abs(target - start);
  if (!total || (goal === 'lose' && target >= start) || (goal === 'gain' && target <= start)) return 0;
  const dir = goal === 'lose' ? -1 : 1, rate = goal === 'lose' ? 0.01 : 0.005;
  let credited = 0;
  for (let i = 1; i < list.length; i++) {
    const a = list[i - 1], b = list[i];
    const change = (b.weightKg - a.weightKg) * dir;
    const allowed = (rate * a.weightKg * (toTime(b.date) - toTime(a.date))) / (7 * DAY);
    credited += change > 0 ? Math.min(change, allowed) : change;
    credited = Math.max(0, credited);
  }
  return Math.min(1, credited / total);
}

export function metrics({ profile, sessions, weights = [], lookup }) {
  const list = sortByDate(sessions);
  const muscles = new Set();
  const best = new Map();
  let personalRecords = 0, totalVolume = 0, totalCardioKm = 0, comebacks = 0;
  list.forEach((s, i) => {
    if (i > 0 && toTime(s.date) - toTime(list[i - 1].date) >= 21 * DAY) comebacks++;
    totalVolume += sessionVolume(s);
    for (const c of s.cardio || []) totalCardioKm += Number(c.distanceKm || 0);
    for (const set of s.sets || []) {
      lookup(set.exerciseId)?.primary.forEach(m => muscles.add(m));
      const prev = best.get(set.exerciseId), w = Number(set.weightKg), r = Number(set.reps);
      if (prev && (w > prev.w || (w === prev.w && r > prev.r))) personalRecords++;
      if (!prev || w > prev.w || (w === prev.w && r > prev.r)) best.set(set.exerciseId, { w, r });
    }
  });
  const goal = Math.min(6, Math.max(1, profile.weeklyGoal || 4));
  const days = ws => new Set(ws.map(s => s.date)).size;
  // WHO 2020: 150 min/week of moderate activity; vigorous minutes (>= 6 MET) count double.
  const moderateMinutes = ws => ws.reduce((sum, s) => sum + (s.cardio || []).reduce((m, c) => {
    const met = cardioMet(c); const mid = met ? (met[0] + met[1]) / 2 : 0;
    return m + (mid >= 6 ? 2 : mid >= 3 ? 1 : 0) * Number(c.durationMinutes || 0);
  }, 0), 0);
  return {
    sessions: list.length,
    profileComplete: profile.sex && profile.birthYear && profile.heightCm && weights.length && profile.goal ? 1 : 0,
    distinctMuscles: muscles.size,
    comebacks,
    activeWeeksBest: longestWeekRun(list, ws => ws.length > 0),
    // A week counts when it meets the weekly goal (capped at 6) and still has at least one rest day.
    goalWeeksBest: longestWeekRun(list, ws => ws.length >= goal && days(ws) <= 6),
    personalRecords,
    totalVolume,
    totalCardioKm,
    activeCardioWeeks: (() => { const w = new Map(); list.forEach(s => { const k = mondayOf(s.date); w.set(k, [...(w.get(k) || []), s]); }); return [...w.values()].filter(ws => moderateMinutes(ws) >= 150).length; })(),
    weightGoalProgress: creditedWeightProgress(weights, profile.targetWeightKg, profile.goal),
  };
}

const applies = (rule, profile) => rule.kind === 'global' || ((rule.goals === 'all' || rule.goals.includes(profile.goal)) && (!rule.needsTarget || profile.targetWeightKg));
const allowed = (rule, caps) => rule.kind === 'global' || rule.free || caps.personalAchievements === 'all';

// Returns progress for every applicable rule and the tiers newly earned. Unlocks are idempotent by id.
export function evaluate(rules, ctx, unlocked, caps, now = new Date().toISOString()) {
  const m = metrics(ctx);
  const items = [], newUnlocks = [];
  let score = 0;
  for (const rule of rules) {
    if (!applies(rule, ctx.profile)) continue;
    const value = m[rule.metric] ?? 0, locked = !allowed(rule, caps);
    let tier = 0;
    rule.tiers.forEach((threshold, i) => {
      if (value < threshold) return;
      tier = i + 1;
      const id = `${rule.id}:${i}`;
      if (unlocked.has(id)) score += rule.points[i];
      else if (!locked) { newUnlocks.push({ id, ruleId: rule.id, tier: i, points: rule.points[i], unlockedAt: now }); score += rule.points[i]; }
    });
    const next = rule.tiers[tier] ?? null;
    items.push({ rule, value, tier, next, pct: next ? Math.min(1, value / next) : 1, locked });
  }
  return { items, newUnlocks, score, metrics: m };
}
