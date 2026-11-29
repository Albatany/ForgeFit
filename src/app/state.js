import { capabilities } from '../domain/entitlements.js';

// One in-memory snapshot of the active profile. Screens read it; actions write through the repo and then reload.
export const state = {
  profileId: null, meta: null, repo: null, profile: null,
  plans: [], sessions: [], weights: [], achievements: [],
  draft: null, restUntil: 0, entitlement: null,
  ui: { chart: 'sessions', search: '', group: 'all', muscle: null, historySearch: '', historyRange: 'all' },
};

// The one place features read plan limits from.
export const caps = () => capabilities(state.entitlement);

export async function reload() {
  const r = state.repo;
  [state.profile, state.plans, state.sessions, state.weights, state.achievements, state.draft] = await Promise.all([
    r.profile.get(), r.plans.list(), r.sessions.list(), r.weights.list(), r.achievements.list(), r.draft.get(),
  ]);
}

export function resetState() {
  Object.assign(state, { profileId: null, meta: null, repo: null, profile: null, plans: [], sessions: [], weights: [], achievements: [], draft: null, restUntil: 0 });
}
