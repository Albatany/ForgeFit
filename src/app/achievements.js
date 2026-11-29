import { state, caps } from './state.js';
import { RULES } from '../domain/achievements/rules.js';
import { evaluate } from '../domain/achievements/engine.js';
import { getExercise } from '../exercises/catalog.js';
import { todayLocal } from '../domain/stats.js';

// Re-evaluates every rule from the full history and stores tiers that were not unlocked yet.
export async function checkAchievements() {
  if (!state.repo) return { newUnlocks: [], score: 0, items: [] };
  const unlocked = new Set(state.achievements.map(a => a.id));
  const result = evaluate(RULES, { profile: state.profile, sessions: state.sessions, weights: state.weights, lookup: getExercise, today: todayLocal() }, unlocked, caps());
  for (const u of result.newUnlocks) await state.repo.achievements.put(u);
  if (result.newUnlocks.length) state.achievements = await state.repo.achievements.list();
  return result;
}

export function currentAchievements() {
  const unlocked = new Set(state.achievements.map(a => a.id));
  return evaluate(RULES, { profile: state.profile, sessions: state.sessions, weights: state.weights, lookup: getExercise, today: todayLocal() }, unlocked, caps());
}
