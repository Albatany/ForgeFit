import { num } from './html.js';
import { motionAllowed } from '../app/device.js';

const seen = new Set();

// The final number is already in the markup; motion only replays the climb once per app session.
export function countUp(el, { duration = 700, key } = {}) {
  const target = Number(el.dataset.count), digits = Number(el.dataset.digits || 0);
  const id = key ?? `${location.hash}|${el.closest('[aria-labelledby],section')?.getAttribute('aria-labelledby') || ''}|${el.dataset.count}|${[...document.querySelectorAll('[data-count]')].indexOf(el)}`;
  if (!Number.isFinite(target) || target === 0 || !motionAllowed() || seen.has(id)) return;
  seen.add(id);
  const start = performance.now();
  el.textContent = num(0, digits);
  const step = now => {
    const p = Math.min(1, (now - start) / duration), eased = 1 - (1 - p) ** 3;
    el.textContent = num(target * eased, digits);
    if (p < 1) requestAnimationFrame(step); else el.textContent = num(target, digits);
  };
  requestAnimationFrame(step);
}
