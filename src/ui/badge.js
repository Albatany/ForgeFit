import { icon } from './html.js';

// Achievement badge: a weight plate seen face-on. The rim colour carries the tier (0 bronze, 1 silver, 2+ gold);
// locked badges are the same plate as a quiet silhouette. Colours come from CSS classes only.
export function badge(ruleIcon, tier, { locked = false, size = 'md' } = {}) {
  const t = locked ? 'locked' : `t${Math.min(tier, 4)}`;
  return `<span class="plate plate-${size} ${t}" aria-hidden="true"><svg viewBox="0 0 64 64">
    <circle class="rim" cx="32" cy="32" r="30"/><circle class="face" cx="32" cy="32" r="24"/>
    <circle class="ring" cx="32" cy="32" r="18"/><circle class="hub" cx="32" cy="32" r="5"/></svg>
    <span class="plate-icon">${icon(ruleIcon)}</span></span>`;
}
