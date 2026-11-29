import { legacySlug, LEGACY_EXERCISES } from '../exercises/legacy-map.js';
import { LIMITS, inRange, isDay, clipText } from '../domain/limits.js';

export const BACKUP_FORMAT = 2;
const PROFILE_FIELDS = ['sex', 'birthYear', 'heightCm', 'bodyFatPct', 'activityLevel', 'goal', 'weeklyGoal', 'targetWeightKg', 'demoLoaded', 'prefs'];

export function detectBackup(data) {
  if (!data || typeof data !== 'object' || data.app !== 'ForgeFit') return 'unknown';
  if (data.schemaVersion === 1 && Array.isArray(data.sessions)) return 'v1';
  if (Number.isInteger(data.format)) return 'v2';
  return 'unknown';
}

export async function exportProfile(repo) {
  const { db } = repo;
  const [profile, plans, sessions, weights, achievements] = await Promise.all([
    repo.profile.get(), db.plans.toArray(), db.sessions.toArray(), db.weights.orderBy('date').toArray(), db.achievements.toArray(),
  ]);
  const byId = (a, b) => a.id.localeCompare(b.id);
  return { app: 'ForgeFit', format: BACKUP_FORMAT, exportedAt: new Date().toISOString(), profile, plans: plans.sort(byId), sessions: sessions.sort(byId), weights, achievements: achievements.sort(byId) };
}

// Imported files are untrusted: every record is checked and invalid ones are skipped with a warning.
function cleanSet(set, warnings, where) {
  const exerciseId = typeof set.exerciseId === 'string' ? set.exerciseId.slice(0, 80) : null;
  if (!exerciseId || !inRange(set.reps, LIMITS.reps) || !inRange(set.weightKg, LIMITS.weightKg)) { warnings.push(`Skipped an invalid set in ${where}.`); return null; }
  return { ...(set.legacyName ? { legacyName: clipText(set.legacyName, LIMITS.name) } : {}), exerciseId, reps: Math.round(Number(set.reps)), weightKg: Number(set.weightKg) };
}
function cleanSession(s, warnings) {
  if (!isDay(s.date) || !inRange(s.durationMinutes, LIMITS.durationMinutes)) { warnings.push(`Skipped session "${clipText(s.name, 40)}" with an invalid date or duration.`); return null; }
  const sets = (Array.isArray(s.sets) ? s.sets : []).slice(0, LIMITS.sessionSets).map(x => cleanSet(x, warnings, s.date)).filter(Boolean);
  const cardio = Array.isArray(s.cardio) ? s.cardio.filter(c => typeof c.activity === 'string' && inRange(c.durationMinutes, LIMITS.durationMinutes) && inRange(c.distanceKm ?? 0, LIMITS.distanceKm))
    .map(c => ({ activity: c.activity.slice(0, 40), durationMinutes: Number(c.durationMinutes), distanceKm: c.distanceKm == null ? null : Number(c.distanceKm) })) : [];
  if (!sets.length && !cardio.length) { warnings.push(`Skipped session on ${s.date} with no valid sets.`); return null; }
  return { ...s, id: String(s.id), createdAt: s.createdAt || `${s.date}T12:00:00.000Z`, name: clipText(s.name, LIMITS.name) || 'Workout', notes: clipText(s.notes, LIMITS.notes), durationMinutes: Number(s.durationMinutes), sets, cardio, kind: s.kind || (cardio.length && !sets.length ? 'cardio' : 'strength') };
}
function cleanPlan(p, warnings) {
  const exercises = (Array.isArray(p.exercises) ? p.exercises : []).slice(0, LIMITS.planExercises)
    .filter(e => typeof e.exerciseId === 'string' && inRange(e.sets, [1, LIMITS.sets]) && inRange(e.reps, LIMITS.reps) && inRange(e.restSeconds, LIMITS.restSeconds))
    .map(e => ({ exerciseId: e.exerciseId.slice(0, 80), sets: Number(e.sets), reps: Number(e.reps), restSeconds: Number(e.restSeconds), ...(e.legacyName ? { legacyName: clipText(e.legacyName, LIMITS.name) } : {}) }));
  if (!exercises.length) { warnings.push(`Skipped plan "${clipText(p.name, 40)}" with no valid exercises.`); return null; }
  const stamp = new Date().toISOString();
  return { ...p, id: String(p.id), createdAt: p.createdAt || stamp, updatedAt: p.updatedAt || p.createdAt || stamp, name: clipText(p.name, LIMITS.name) || 'Workout', focus: clipText(p.focus, 30) || 'Custom', notes: clipText(p.notes, LIMITS.notes), exercises };
}
function cleanWeight(w, warnings) {
  if (!isDay(w.date) || !inRange(w.weightKg, LIMITS.bodyWeightKg)) { warnings.push(`Skipped an invalid body weight entry (${clipText(w.date, 12)}).`); return null; }
  return { date: w.date, weightKg: Number(w.weightKg) };
}

async function write(repo, { profile, plans, sessions, weights, achievements = [] }, mode) {
  const { db } = repo;
  await db.transaction('rw', [db.plans, db.sessions, db.weights, db.achievements, db.profile], async () => {
    if (mode === 'replace') await Promise.all([db.plans.clear(), db.sessions.clear(), db.weights.clear(), db.achievements.clear()]);
    if (profile) {
      const current = await db.profile.get('me');
      const patch = Object.fromEntries(PROFILE_FIELDS.filter(k => profile[k] !== undefined).map(k => [k, profile[k]]));
      await db.profile.put({ ...current, ...patch, prefs: { ...current.prefs, ...(patch.prefs || {}) }, id: 'me' });
    }
    await db.plans.bulkPut(plans);
    await db.sessions.bulkPut(sessions);
    for (const w of weights) {
      const existing = await db.weights.where('date').equals(w.date).first();
      await db.weights.put({ id: existing?.id || w.id || crypto.randomUUID(), ...w });
    }
    await db.achievements.bulkPut(achievements);
  });
}

export async function importBackup(repo, data, { mode = 'merge' } = {}) {
  if (detectBackup(data) === 'v1') return importLegacyV1(repo, data);
  if (!data || data.app !== 'ForgeFit') throw new Error('This file is not a ForgeFit backup.');
  if (!Number.isInteger(data.format) || data.format > BACKUP_FORMAT) throw new Error('This backup comes from a newer ForgeFit. Update the app first.');
  const warnings = [];
  const plans = (data.plans || []).map(p => cleanPlan(p, warnings)).filter(Boolean);
  const sessions = (data.sessions || []).map(s => cleanSession(s, warnings)).filter(Boolean);
  const weights = (data.weights || []).map(w => cleanWeight(w, warnings)).filter(Boolean).map((w, i) => ({ ...w, id: data.weights[i]?.id }));
  const achievements = (data.achievements || []).filter(a => typeof a.id === 'string');
  await write(repo, { profile: data.profile, plans, sessions, weights, achievements }, mode);
  return { plans: plans.length, sessions: sessions.length, weights: weights.length, warnings };
}

// 1.x export: { app, schemaVersion: 1, user, plans, sessions (completedOn, sets with numeric exerciseId), weights (measuredOn) }.
export async function importLegacyV1(repo, data) {
  if (detectBackup(data) !== 'v1') throw new Error('This file is not a ForgeFit 1.x export.');
  const warnings = [];
  const mapExercise = (x, where) => {
    const known = LEGACY_EXERCISES[x.exerciseId];
    if (!known) warnings.push(`Unknown 1.x exercise #${x.exerciseId} in ${where} was kept as "${x.name || 'Legacy exercise'}".`);
    return { exerciseId: legacySlug(x.exerciseId), ...(known ? {} : { legacyName: x.name || 'Legacy exercise' }) };
  };
  const plans = (data.plans || []).map(p => cleanPlan({
    id: `v1-plan-${p.id}`, name: p.name, focus: p.focus, notes: p.notes, source: 'v1', createdAt: new Date().toISOString(),
    exercises: (p.exercises || []).map(e => ({ ...mapExercise(e, `plan "${p.name}"`), sets: e.sets, reps: e.reps, restSeconds: e.restSeconds })),
  }, warnings)).filter(Boolean);
  const sessions = (data.sessions || []).map(s => cleanSession({
    id: `v1-session-${s.id}`, name: s.name, date: s.completedOn, durationMinutes: s.durationMinutes, notes: s.notes, source: 'v1', kind: 'strength',
    createdAt: `${s.completedOn}T12:00:00.000Z`,
    sets: (s.sets || []).map(x => ({ ...mapExercise(x, `session "${s.name}"`), reps: x.reps, weightKg: x.weightKg })),
  }, warnings)).filter(Boolean);
  const weights = (data.weights || []).map(w => cleanWeight({ date: w.measuredOn, weightKg: w.weightKg }, warnings)).filter(Boolean);
  const u = data.user || {};
  const profile = { weeklyGoal: inRange(u.weeklyGoal, LIMITS.weeklyGoal) ? u.weeklyGoal : 4, targetWeightKg: inRange(u.targetWeight, LIMITS.bodyWeightKg) ? Number(u.targetWeight) : null, demoLoaded: Boolean(u.demoLoaded) };
  await write(repo, { profile, plans, sessions, weights }, 'merge');
  return { plans: plans.length, sessions: sessions.length, weights: weights.length, warnings };
}
