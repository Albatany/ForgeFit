import config from '../../config/plans.json';

export const PLANS = config;

// Every feature check goes through these capabilities; nothing else in the app compares plan names.
export function capabilities(entitlement) {
  const plan = entitlement && config.plans[entitlement.plan] ? entitlement.plan : 'free';
  const caps = { plan, ...config.plans[plan], always: [...config.alwaysFree] };
  if (plan === 'pro' && entitlement?.lifetime) caps.badge = 'founder';
  return caps;
}
export const simAllowed = (caps, exercise) => Boolean(exercise?.sim) && (exercise.free || caps.sim2d === 'all');
export const boardAllowed = (caps, board) => caps.leaderboardBoards === 'all' || caps.leaderboardBoards.includes(board);
export const priceOf = (productId, currency) => config.products.find(p => p.id === productId)?.prices[currency] ?? null;
export const defaultCurrency = country => config.defaultCurrency[country] || config.defaultCurrency['*'];
