// Typical starting ranges by goal and exercise type. Basis: ACSM position stands (2009 progression models; 2026 overview of
// reviews: >=80% 1RM for 2-3 sets builds strength, >=10 sets/week per muscle builds size); see docs/science.md.
const TABLE = {
  strength: { compound: { sets: [2, 4], reps: [3, 8], restSeconds: [120, 300] }, isolation: { sets: [2, 3], reps: [6, 10], restSeconds: [90, 120] } },
  general: { compound: { sets: [3, 4], reps: [6, 12], restSeconds: [90, 180] }, isolation: { sets: [2, 4], reps: [8, 15], restSeconds: [60, 90] } },
  endurance: { compound: { sets: [2, 3], reps: [12, 20], restSeconds: [60, 90] }, isolation: { sets: [2, 3], reps: [15, 20], restSeconds: [30, 60] } },
};
const GOAL = { strength: 'strength', endurance: 'endurance', gain: 'general', lose: 'general', maintain: 'general', general: 'general' };

export function prescription({ goal = 'general', mechanic = 'compound', hold = false } = {}) {
  if (hold) return { sets: [2, 4], holdSeconds: [20, 60], restSeconds: [30, 60] };
  const row = TABLE[GOAL[goal] || 'general'];
  return { ...row[mechanic === 'isolation' ? 'isolation' : 'compound'] };
}
