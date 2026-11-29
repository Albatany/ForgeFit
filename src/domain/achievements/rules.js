// Achievement rules are data. `metric` names a value computed by engine.js; `tiers` are thresholds; `points`
// feed the achievement score. Thresholds were reviewed so none rewards risky behaviour (docs/science.md, section 10).
// kind: global = anyone can earn it; personal = depends on the profile's goal (`goals`).
// free: personal rules that the Free plan can unlock; the rest need personalAchievements === 'all'.
export const RULES = [
  { id: 'first-session', kind: 'global', metric: 'sessions', tiers: [1], points: [10], icon: 'bolt' },
  { id: 'sessions', kind: 'global', metric: 'sessions', tiers: [10, 50, 100, 250], points: [10, 20, 40, 80], icon: 'dumbbell' },
  { id: 'profile-complete', kind: 'global', metric: 'profileComplete', tiers: [1], points: [10], icon: 'user' },
  { id: 'muscle-explorer', kind: 'global', metric: 'distinctMuscles', tiers: [5, 10, 15], points: [10, 20, 40], icon: 'body' },
  { id: 'comeback', kind: 'global', metric: 'comebacks', tiers: [1, 3], points: [15, 30], icon: 'heart' },
  { id: 'active-weeks', kind: 'global', metric: 'activeWeeksBest', tiers: [4, 12, 26, 52], points: [10, 20, 40, 80], icon: 'calendar' },
  { id: 'goal-weeks', kind: 'personal', free: true, goals: 'all', metric: 'goalWeeksBest', tiers: [2, 4, 8, 12, 26], points: [10, 20, 30, 50, 80], icon: 'target' },
  { id: 'personal-records', kind: 'personal', free: true, goals: 'all', metric: 'personalRecords', tiers: [1, 10, 25, 50], points: [10, 20, 40, 60], icon: 'trophy' },
  { id: 'weight-goal', kind: 'personal', free: true, goals: ['lose', 'gain'], needsTarget: true, metric: 'weightGoalProgress', tiers: [0.25, 0.5, 0.75, 1], points: [10, 20, 30, 60], icon: 'weight', fraction: true },
  { id: 'volume', kind: 'personal', goals: ['strength', 'gain', 'general', 'maintain', 'lose'], metric: 'totalVolume', tiers: [10000, 50000, 100000, 500000, 1000000], points: [10, 20, 30, 50, 80], icon: 'chart' },
  { id: 'cardio-distance', kind: 'personal', goals: ['endurance', 'lose', 'general', 'maintain'], metric: 'totalCardioKm', tiers: [10, 50, 100, 500], points: [10, 20, 30, 60], icon: 'run' },
  { id: 'cardio-weeks', kind: 'personal', goals: ['endurance', 'lose', 'general', 'maintain'], metric: 'activeCardioWeeks', tiers: [1, 4, 12, 26], points: [10, 20, 40, 60], icon: 'flame' },
];
