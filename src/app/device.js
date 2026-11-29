// Decides whether to run decorative motion. Thresholds: <= 2 GB RAM (navigator.deviceMemory, Chromium only),
// <= 2 logical cores, or no WebGL. Unknown values are not treated as weak.
export function readDevice(win = globalThis) {
  const nav = win.navigator || {};
  let webgl;
  try { const c = win.document?.createElement('canvas'); webgl = Boolean(c && (c.getContext('webgl') || c.getContext('experimental-webgl'))); } catch { webgl = false; }
  return {
    deviceMemory: nav.deviceMemory, hardwareConcurrency: nav.hardwareConcurrency, webgl,
    reducedMotion: Boolean(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  };
}

export function detectLowPower(device) {
  const reasons = [];
  if (Number.isFinite(device.deviceMemory) && device.deviceMemory <= 2) reasons.push('memory');
  if (Number.isFinite(device.hardwareConcurrency) && device.hardwareConcurrency <= 2) reasons.push('cpu');
  if (device.webgl === false) reasons.push('webgl');
  return { auto: reasons.length > 0, reasons };
}

export function resolveMotion(pref = 'auto', device) {
  if (device.reducedMotion) return 'low';
  if (pref === 'on') return 'full';
  if (pref === 'low') return 'low';
  return detectLowPower(device).auto ? 'low' : 'full';
}

export function applyMotion(pref) {
  if (typeof document === 'undefined') return 'full';
  const mode = resolveMotion(pref || 'auto', readDevice());
  document.documentElement.dataset.motion = mode;
  return mode;
}
export const motionAllowed = () => typeof document !== 'undefined' && document.documentElement.dataset.motion !== 'low';
