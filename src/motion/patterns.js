// Movement patterns as keyframed rig angles (see rig.js for the angle conventions).
// Each cycle runs t = 0..1 and returns to its start. `phases` label each stretch for the caption and the breathing cue.
// `tempo` is seconds per phase kind; the player turns it into wall-clock time.
const FLOOR = 380;
const stand = (x = 120) => ({ type: 'feet', x, y: FLOOR });

export const PATTERNS = {
  squat: {
    // Hands sit wide on the bar; the side view folds that 3D grip into an elbow angle no real arm makes, so it is not checked.
    root: stand(), load: 'barbell-back', props: ['floor'], balance: 'trunk', skipLimits: ['elbow', 'elbow2'],
    keys: [
      { t: 0, a: { shank: 0, thigh: 0, trunk: 4, upper: -30, fore: 160 } },
      { t: 0.55, a: { shank: 34, thigh: -74, trunk: 42, upper: -10, fore: 175 } },
      { t: 0.65, a: { shank: 34, thigh: -74, trunk: 42, upper: -10, fore: 175 } },
      { t: 1, a: { shank: 0, thigh: 0, trunk: 4, upper: -30, fore: 160 } },
    ],
    phases: [{ to: 0.55, kind: 'lower' }, { to: 0.65, kind: 'pause' }, { to: 1, kind: 'lift' }],
  },
  hinge: {
    root: stand(), load: 'barbell-hands', props: ['floor'], balance: 'hands',
    keys: [
      { t: 0, a: { shank: 2, thigh: -2, trunk: 2, upper: 0, fore: 0 } },
      { t: 0.28, a: { shank: 8, thigh: -24, trunk: 30, upper: -1, fore: -1 } },
      { t: 0.55, a: { shank: 12, thigh: -44, trunk: 56, upper: -2, fore: -2 } },
      { t: 0.65, a: { shank: 12, thigh: -44, trunk: 56, upper: -2, fore: -2 } },
      { t: 0.82, a: { shank: 8, thigh: -24, trunk: 30, upper: -1, fore: -1 } },
      { t: 1, a: { shank: 2, thigh: -2, trunk: 2, upper: 0, fore: 0 } },
    ],
    phases: [{ to: 0.55, kind: 'lower' }, { to: 0.65, kind: 'pause' }, { to: 1, kind: 'lift' }],
  },
  deadlift: {
    root: stand(), load: 'barbell-hands', props: ['floor'], balance: 'hands',
    keys: [
      { t: 0, a: { shank: 14, thigh: -52, trunk: 60, upper: -4, fore: -4 } },
      { t: 0.4, a: { shank: 2, thigh: -2, trunk: 2, upper: 0, fore: 0 } },
      { t: 0.5, a: { shank: 2, thigh: -2, trunk: 2, upper: 0, fore: 0 } },
      { t: 1, a: { shank: 14, thigh: -52, trunk: 60, upper: -4, fore: -4 } },
    ],
    phases: [{ to: 0.4, kind: 'lift' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  lunge: {
    root: stand(150), load: 'dumbbells-sides', props: ['floor'],
    keys: [
      { t: 0, a: { shank: 0, thigh: 0, trunk: 2, shank2: 0, thigh2: 0, upper: 0, fore: 0 } },
      { t: 0.55, a: { shank: 12, thigh: -78, trunk: 4, shank2: 82, thigh2: 12, upper: 0, fore: 0 } },
      { t: 0.65, a: { shank: 12, thigh: -78, trunk: 4, shank2: 82, thigh2: 12, upper: 0, fore: 0 } },
      { t: 1, a: { shank: 0, thigh: 0, trunk: 2, shank2: 0, thigh2: 0, upper: 0, fore: 0 } },
    ],
    phases: [{ to: 0.55, kind: 'lower' }, { to: 0.65, kind: 'pause' }, { to: 1, kind: 'lift' }],
  },
  'bench-press': {
    root: { type: 'hip', x: 150, y: 300 }, load: 'barbell-hands', props: ['floor', 'bench'],
    keys: [
      { t: 0, a: { trunk: -90, thigh: -62, shank: 0, upper: 180, fore: 180 } },
      { t: 0.55, a: { trunk: -90, thigh: -62, shank: 0, upper: 52, fore: 172 } },
      { t: 0.62, a: { trunk: -90, thigh: -62, shank: 0, upper: 52, fore: 172 } },
      { t: 1, a: { trunk: -90, thigh: -62, shank: 0, upper: 180, fore: 180 } },
    ],
    phases: [{ to: 0.55, kind: 'lower' }, { to: 0.62, kind: 'pause' }, { to: 1, kind: 'press' }],
  },
  'push-up': {
    root: { type: 'hands', x: 200, y: FLOOR }, props: ['floor'],
    keys: [
      { t: 0, a: { fore: 0, upper: 0, trunk: 74, thigh: 74, shank: 74 } },
      { t: 0.55, a: { fore: 2, upper: -112, trunk: 84, thigh: 84, shank: 84 } },
      { t: 0.62, a: { fore: 2, upper: -112, trunk: 84, thigh: 84, shank: 84 } },
      { t: 1, a: { fore: 0, upper: 0, trunk: 74, thigh: 74, shank: 74 } },
    ],
    phases: [{ to: 0.55, kind: 'lower' }, { to: 0.62, kind: 'pause' }, { to: 1, kind: 'press' }],
  },
  'overhead-press': {
    root: stand(), load: 'barbell-hands', props: ['floor'], balance: 'trunk',
    keys: [
      { t: 0, a: { trunk: 0, upper: 38, fore: 168 } },
      { t: 0.4, a: { trunk: 0, upper: 172, fore: 178 } },
      { t: 0.5, a: { trunk: 0, upper: 172, fore: 178 } },
      { t: 1, a: { trunk: 0, upper: 38, fore: 168 } },
    ],
    phases: [{ to: 0.4, kind: 'press' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  row: {
    root: stand(), load: 'barbell-hands', props: ['floor'], balance: 'trunk',
    keys: [
      { t: 0, a: { shank: 12, thigh: -26, trunk: 62, upper: 0, fore: 0 } },
      { t: 0.4, a: { shank: 12, thigh: -26, trunk: 62, upper: -78, fore: 14 } },
      { t: 0.5, a: { shank: 12, thigh: -26, trunk: 62, upper: -78, fore: 14 } },
      { t: 1, a: { shank: 12, thigh: -26, trunk: 62, upper: 0, fore: 0 } },
    ],
    phases: [{ to: 0.4, kind: 'pull' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  'seated-row': {
    root: { type: 'hip', x: 110, y: 330 }, load: 'handle', props: ['floor', 'cable-low'],
    keys: [
      { t: 0, a: { trunk: 4, thigh: -84, shank: -70, upper: 88, fore: 90 } },
      { t: 0.4, a: { trunk: -2, thigh: -84, shank: -70, upper: -42, fore: 88 } },
      { t: 0.5, a: { trunk: -2, thigh: -84, shank: -70, upper: -42, fore: 88 } },
      { t: 1, a: { trunk: 4, thigh: -84, shank: -70, upper: 88, fore: 90 } },
    ],
    phases: [{ to: 0.4, kind: 'pull' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'return' }],
  },
  'face-pull': {
    root: stand(110), load: 'rope', props: ['floor', 'cable-high'], balance: 'trunk',
    keys: [
      { t: 0, a: { trunk: -4, upper: 96, fore: 98 } },
      { t: 0.4, a: { trunk: -4, upper: -60, fore: 90 } },
      { t: 0.5, a: { trunk: -4, upper: -60, fore: 90 } },
      { t: 1, a: { trunk: -4, upper: 96, fore: 98 } },
    ],
    phases: [{ to: 0.4, kind: 'pull' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'return' }],
  },
  pulldown: {
    root: { type: 'hip', x: 120, y: 300 }, load: 'bar-overhead', props: ['floor', 'seat', 'cable-high'],
    keys: [
      { t: 0, a: { trunk: -8, thigh: -90, shank: 0, upper: 172, fore: 178 } },
      { t: 0.4, a: { trunk: -14, thigh: -90, shank: 0, upper: 22, fore: 168 } },
      { t: 0.5, a: { trunk: -14, thigh: -90, shank: 0, upper: 22, fore: 168 } },
      { t: 1, a: { trunk: -8, thigh: -90, shank: 0, upper: 172, fore: 178 } },
    ],
    phases: [{ to: 0.4, kind: 'pull' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'return' }],
  },
  'pull-up': {
    root: { type: 'hands', x: 130, y: 70 }, props: ['bar'],
    keys: [
      { t: 0, a: { fore: 180, upper: 180, trunk: 0, thigh: 0, shank: 0 } },
      { t: 0.45, a: { fore: 172, upper: 28, trunk: 8, thigh: -6, shank: 8 } },
      { t: 0.55, a: { fore: 172, upper: 28, trunk: 8, thigh: -6, shank: 8 } },
      { t: 1, a: { fore: 180, upper: 180, trunk: 0, thigh: 0, shank: 0 } },
    ],
    phases: [{ to: 0.45, kind: 'pull' }, { to: 0.55, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  curl: {
    root: stand(), load: 'dumbbells-hands', props: ['floor'], balance: 'trunk',
    keys: [
      { t: 0, a: { upper: 4, fore: 4 } },
      { t: 0.4, a: { upper: 8, fore: 148 } },
      { t: 0.5, a: { upper: 8, fore: 148 } },
      { t: 1, a: { upper: 4, fore: 4 } },
    ],
    phases: [{ to: 0.4, kind: 'lift' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  pushdown: {
    root: stand(110), load: 'bar-cable', props: ['floor', 'cable-high'], balance: 'trunk',
    keys: [
      { t: 0, a: { trunk: 10, upper: 4, fore: 96 } },
      { t: 0.4, a: { trunk: 10, upper: 4, fore: 6 } },
      { t: 0.5, a: { trunk: 10, upper: 4, fore: 6 } },
      { t: 1, a: { trunk: 10, upper: 4, fore: 96 } },
    ],
    phases: [{ to: 0.4, kind: 'press' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'return' }],
  },
  'overhead-extension': {
    root: stand(), load: 'dumbbell-overhead', props: ['floor'], balance: 'trunk',
    keys: [
      { t: 0, a: { upper: 168, fore: 178 } },
      { t: 0.55, a: { upper: 160, fore: 312 } },
      { t: 0.62, a: { upper: 160, fore: 312 } },
      { t: 1, a: { upper: 168, fore: 178 } },
    ],
    phases: [{ to: 0.55, kind: 'lower' }, { to: 0.62, kind: 'pause' }, { to: 1, kind: 'lift' }],
  },
  'lateral-raise': {
    view: 'front', root: stand(), load: 'dumbbells-hands', props: ['floor'],
    keys: [{ t: 0, a: { upper: 8, fore: 10 } }, { t: 0.4, a: { upper: 86, fore: 90 } }, { t: 0.5, a: { upper: 86, fore: 90 } }, { t: 1, a: { upper: 8, fore: 10 } }],
    phases: [{ to: 0.4, kind: 'lift' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  'calf-raise': {
    root: { type: 'toes', x: 138, y: FLOOR }, props: ['floor', 'step'], balance: 'trunk',
    keys: [{ t: 0, a: { foot: -8 } }, { t: 0.4, a: { foot: 30 } }, { t: 0.55, a: { foot: 30 } }, { t: 1, a: { foot: -8 } }],
    phases: [{ to: 0.4, kind: 'lift' }, { to: 0.55, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  'leg-curl': {
    root: { type: 'hip', x: 150, y: 300 }, props: ['floor', 'bench-flat'],
    keys: [{ t: 0, a: { trunk: -90, thigh: -90, shank: -96, upper: 170, fore: 150 } }, { t: 0.4, a: { trunk: -90, thigh: -90, shank: -200, upper: 170, fore: 150 } }, { t: 0.5, a: { trunk: -90, thigh: -90, shank: -200, upper: 170, fore: 150 } }, { t: 1, a: { trunk: -90, thigh: -90, shank: -96, upper: 170, fore: 150 } }],
    phases: [{ to: 0.4, kind: 'lift' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  'leg-extension': {
    root: { type: 'hip', x: 120, y: 300 }, props: ['floor', 'seat'],
    keys: [{ t: 0, a: { trunk: -6, thigh: -90, shank: -4, upper: 10, fore: 30 } }, { t: 0.4, a: { trunk: -6, thigh: -90, shank: -88, upper: 10, fore: 30 } }, { t: 0.5, a: { trunk: -6, thigh: -90, shank: -88, upper: 10, fore: 30 } }, { t: 1, a: { trunk: -6, thigh: -90, shank: -4, upper: 10, fore: 30 } }],
    phases: [{ to: 0.4, kind: 'lift' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  'hip-thrust': {
    root: stand(170), load: 'barbell-hips', props: ['floor', 'bench-side'],
    keys: [{ t: 0, a: { shank: -12, thigh: -132, trunk: -56, upper: 40, fore: 120 } }, { t: 0.4, a: { shank: -4, thigh: -88, trunk: -90, upper: 40, fore: 120 } }, { t: 0.5, a: { shank: -4, thigh: -88, trunk: -90, upper: 40, fore: 120 } }, { t: 1, a: { shank: -12, thigh: -132, trunk: -56, upper: 40, fore: 120 } }],
    phases: [{ to: 0.4, kind: 'lift' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  crunch: {
    root: { type: 'hip', x: 140, y: 372 }, props: ['floor'],
    keys: [{ t: 0, a: { trunk: -90, thigh: -128, shank: -38, upper: 160, fore: 170 } }, { t: 0.4, a: { trunk: -62, thigh: -128, shank: -38, upper: 150, fore: 165 } }, { t: 0.5, a: { trunk: -62, thigh: -128, shank: -38, upper: 150, fore: 165 } }, { t: 1, a: { trunk: -90, thigh: -128, shank: -38, upper: 160, fore: 170 } }],
    phases: [{ to: 0.4, kind: 'lift' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  'cable-crunch': {
    root: { type: 'knees', x: 140, y: FLOOR - 4 }, load: 'rope-head', props: ['floor', 'cable-high'],
    keys: [{ t: 0, a: { shank: -90, thigh: 14, trunk: 22, upper: 150, fore: 200 } }, { t: 0.4, a: { shank: -90, thigh: 14, trunk: 96, upper: 76, fore: 126 } }, { t: 0.5, a: { shank: -90, thigh: 14, trunk: 96, upper: 76, fore: 126 } }, { t: 1, a: { shank: -90, thigh: 14, trunk: 22, upper: 150, fore: 200 } }],
    phases: [{ to: 0.4, kind: 'lift' }, { to: 0.5, kind: 'pause' }, { to: 1, kind: 'return' }],
  },
  'hanging-knee-raise': {
    root: { type: 'hands', x: 130, y: 70 }, props: ['bar'],
    keys: [{ t: 0, a: { fore: 180, upper: 180, trunk: 0, thigh: 0, shank: 0 } }, { t: 0.45, a: { fore: 180, upper: 178, trunk: -6, thigh: -128, shank: 6 } }, { t: 0.55, a: { fore: 180, upper: 178, trunk: -6, thigh: -128, shank: 6 } }, { t: 1, a: { fore: 180, upper: 180, trunk: 0, thigh: 0, shank: 0 } }],
    phases: [{ to: 0.45, kind: 'lift' }, { to: 0.55, kind: 'pause' }, { to: 1, kind: 'lower' }],
  },
  plank: {
    hold: true, root: { type: 'hands', x: 200, y: FLOOR }, props: ['floor'],
    keys: [{ t: 0, a: { fore: -90, upper: 0, trunk: 84, thigh: 84, shank: 84 } }, { t: 0.5, a: { fore: -90, upper: 0, trunk: 85, thigh: 85, shank: 85 } }, { t: 1, a: { fore: -90, upper: 0, trunk: 84, thigh: 84, shank: 84 } }],
    phases: [{ to: 1, kind: 'hold' }],
  },
};

// Load and grip variants reuse a pattern's geometry with different hands or a different bar position.
export const VARIANTS = {
  goblet: { trunkShift: -8, arms: { upper: 18, fore: 168 } },
  'barbell-front': { trunkShift: -14, arms: { upper: 96, fore: 236 } },
  none: { arms: { upper: 78, fore: 82 } },
};

const ease = x => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);

export function poseAt(pattern, t, variant = null) {
  const keys = pattern.keys;
  const tt = Math.min(1, Math.max(0, t));
  let i = keys.findIndex(k => k.t >= tt);
  if (i <= 0) i = 1;
  const k0 = keys[i - 1], k1 = keys[i];
  const span = k1.t - k0.t || 1;
  const f = ease((tt - k0.t) / span);
  const a = {};
  for (const name of new Set([...Object.keys(k0.a), ...Object.keys(k1.a)])) {
    const v0 = k0.a[name] ?? 0, v1 = k1.a[name] ?? 0;
    a[name] = v0 + (v1 - v0) * f;
  }
  const v = variant && VARIANTS[variant];
  if (v?.arms) Object.assign(a, v.arms);
  if (v?.trunkShift && a.trunk) a.trunk = a.trunk * (1 + v.trunkShift / 100);
  return { root: pattern.root, a };
}

export const phaseAt = (pattern, t) => pattern.phases.find(p => t <= p.to + 1e-9) || pattern.phases.at(-1);
