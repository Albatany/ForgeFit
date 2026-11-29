import { solve, SEG } from './rig.js';
import { PATTERNS, poseAt, phaseAt } from './patterns.js';

// Seconds per phase kind. Lowering slowly and lifting with control is the common coaching convention, not a measured optimum.
export const TEMPO = { lower: 2, lift: 1, press: 1, pull: 1, return: 2, pause: 0.5, hold: 4 };
const WIDTH = { trunk: 22, thigh: 15, shank: 11, upper: 10, fore: 8, foot: 7 };
const deg = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const len = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

export function cycleSeconds(pattern) {
  let prev = 0, total = 0;
  for (const p of pattern.phases) { total += TEMPO[p.kind] ?? 1; prev = p.to; }
  return Math.max(total, prev);
}

// Map wall-clock progress (0..1 of the cycle) to pattern time so each phase lasts its tempo.
export function patternTime(pattern, progress) {
  const durations = pattern.phases.map(p => TEMPO[p.kind] ?? 1), total = durations.reduce((a, b) => a + b, 0);
  let acc = 0, from = 0;
  for (let i = 0; i < pattern.phases.length; i++) {
    const share = durations[i] / total;
    if (progress <= acc + share || i === pattern.phases.length - 1) return from + ((progress - acc) / share) * (pattern.phases[i].to - from);
    acc += share; from = pattern.phases[i].to;
  }
  return 1;
}

// Segment lengths are fixed by the rig, so frames only change translate/rotate (no scaling of rounded ends).
const seg = (name, cls) => {
  const base = name.replace(/2$/, ''), w = WIDTH[base], l = SEG[base];
  return `<g class="seg ${cls}" data-seg="${name}"><rect x="${-w / 2}" y="${-w / 2}" width="${l + w}" height="${w}" rx="${w / 2}"/></g>`;
};

const PROPS = {
  floor: '<line class="prop-line" x1="-200" y1="386" x2="500" y2="386"/>',
  bench: '<rect class="prop" x="40" y="304" width="150" height="10" rx="3"/><rect class="prop" x="64" y="314" width="8" height="72"/><rect class="prop" x="160" y="314" width="8" height="72"/>',
  'bench-flat': '<rect class="prop" x="40" y="310" width="140" height="10" rx="3"/><rect class="prop" x="60" y="320" width="8" height="66"/><rect class="prop" x="152" y="320" width="8" height="66"/>',
  'bench-side': '<rect class="prop" x="20" y="300" width="40" height="86" rx="3"/>',
  seat: '<rect class="prop" x="88" y="306" width="60" height="10" rx="3"/><rect class="prop" x="112" y="316" width="10" height="70"/>',
  bar: '<line class="prop-line thick" x1="60" y1="70" x2="240" y2="70"/>',
  step: '<rect class="prop" x="96" y="382" width="70" height="8" rx="2"/>',
  'cable-high': '<circle class="prop" cx="250" cy="40" r="7"/><line class="prop-line" x1="250" y1="40" x2="250" y2="386"/>',
  'cable-low': '<circle class="prop" cx="270" cy="360" r="7"/><line class="prop-line" x1="270" y1="20" x2="270" y2="386"/>',
};

const LOAD = {
  'barbell-back': j => ({ x: j.shoulder.x - 9, y: j.shoulder.y + 3, kind: 'plate' }),
  'barbell-front': j => ({ x: j.shoulder.x + 8, y: j.shoulder.y + 2, kind: 'plate' }),
  'barbell-hands': j => ({ x: j.hand.x, y: j.hand.y, kind: 'plate' }),
  'barbell-hips': j => ({ x: j.hip.x + 2, y: j.hip.y - 10, kind: 'plate' }),
  'dumbbells-hands': j => ({ x: j.hand.x, y: j.hand.y, kind: 'dumbbell' }),
  'dumbbells-sides': j => ({ x: j.hand.x, y: j.hand.y, kind: 'dumbbell' }),
  'dumbbell-overhead': j => ({ x: j.hand.x, y: j.hand.y, kind: 'dumbbell' }),
  goblet: j => ({ x: j.hand.x + 6, y: j.hand.y, kind: 'bell' }),
  handle: j => ({ x: j.hand.x, y: j.hand.y, kind: 'handle', cable: [270, 360] }),
  rope: j => ({ x: j.hand.x, y: j.hand.y, kind: 'handle', cable: [250, 40] }),
  'rope-head': j => ({ x: j.hand.x, y: j.hand.y, kind: 'handle', cable: [250, 40] }),
  'bar-overhead': j => ({ x: j.hand.x, y: j.hand.y, kind: 'handle', cable: [250, 40] }),
  'bar-cable': j => ({ x: j.hand.x, y: j.hand.y, kind: 'handle', cable: [250, 40] }),
};
const loadShape = kind => ({
  plate: '<circle class="load" r="17"/><circle class="load-hub" r="4"/>',
  dumbbell: '<rect class="load" x="-10" y="-6" width="20" height="12" rx="4"/>',
  bell: '<circle class="load" r="10"/>',
  handle: '<rect class="load" x="-6" y="-3" width="12" height="6" rx="3"/>',
}[kind]);

export function figureMarkup(pattern, { load } = {}) {
  const front = pattern.view === 'front';
  const loadKind = load && LOAD[load] ? LOAD[load]({ hand: { x: 0, y: 0 }, shoulder: { x: 0, y: 0 }, hip: { x: 0, y: 0 } }) : null;
  return `<svg class="sim" viewBox="0 0 300 400" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    ${(pattern.props || []).map(p => PROPS[p] || '').join('')}
    ${loadKind?.cable ? '<g class="cable" data-cable><rect x="0" y="-1" width="10" height="2"/></g>' : ''}
    ${front ? '' : `${seg('thigh2', 'far')}${seg('shank2', 'far')}${seg('foot2', 'far')}${seg('upper2', 'far')}${seg('fore2', 'far')}`}
    ${seg('thigh', 'near')}${seg('shank', 'near')}${seg('foot', 'near')}${seg('trunk', 'near')}
    ${load === 'barbell-back' ? `<g class="load-g" data-load>${loadShape('plate')}</g>` : ''}
    <g class="seg near" data-seg="head"><circle r="${SEG.head}"/></g>
    ${seg('upper', 'near')}${seg('fore', 'near')}${front ? `${seg('upper2', 'near')}${seg('fore2', 'near')}` : ''}
    ${loadKind && load !== 'barbell-back' ? `<g class="load-g" data-load>${loadShape(loadKind.kind)}</g>${front ? `<g class="load-g" data-load2>${loadShape(loadKind.kind)}</g>` : ''}` : ''}
  </svg>`;
}

const place = (el, a, b) => { if (el) el.setAttribute('transform', `translate(${a.x.toFixed(2)} ${a.y.toFixed(2)}) rotate(${deg(a, b).toFixed(2)})`); };
const stretch = (el, a, b) => { if (el) el.setAttribute('transform', `translate(${a.x.toFixed(2)} ${a.y.toFixed(2)}) rotate(${deg(a, b).toFixed(2)}) scale(${(len(a, b) / 10).toFixed(4)} 1)`); };
const at = (el, p) => { if (el) el.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`); };

// Front view (lateral raise): a simple mirrored figure driven by the same arm angles as abduction.
function solveFront(pose) {
  const cx = pose.root.x, floor = pose.root.y, hip = { x: cx, y: floor - 86 }, shoulder = { x: cx, y: hip.y - SEG.trunk };
  const arm = (side, upper, fore) => {
    const s = { x: cx + side * 16, y: shoulder.y + 4 };
    const e = { x: s.x + side * Math.sin((upper * Math.PI) / 180) * SEG.upper, y: s.y + Math.cos((upper * Math.PI) / 180) * SEG.upper };
    return { s, e, h: { x: e.x + side * Math.sin((fore * Math.PI) / 180) * SEG.fore, y: e.y + Math.cos((fore * Math.PI) / 180) * SEG.fore } };
  };
  const r = arm(1, pose.a.upper, pose.a.fore), l = arm(-1, pose.a.upper, pose.a.fore);
  return { hipL: { x: cx - 8, y: hip.y }, hipR: { x: cx + 8, y: hip.y }, hip, shoulder, head: { x: cx, y: shoulder.y - SEG.neck - SEG.head }, r, l, floor };
}

export function drawPose(svg, pattern, pose, load) {
  const q = name => svg.querySelector(`[data-seg="${name}"]`);
  if (pattern.view === 'front') {
    const f = solveFront(pose);
    place(q('trunk'), { x: f.hip.x, y: f.hip.y }, f.shoulder);
    place(q('thigh'), f.hipL, { x: f.hipL.x - 2, y: f.floor - 44 }); place(q('shank'), { x: f.hipL.x - 2, y: f.floor - 44 }, { x: f.hipL.x - 2, y: f.floor });
    place(q('foot'), { x: f.hipL.x - 2, y: f.floor }, { x: f.hipL.x - 12, y: f.floor });
    place(q('upper'), f.r.s, f.r.e); place(q('fore'), f.r.e, f.r.h); place(q('upper2'), f.l.s, f.l.e); place(q('fore2'), f.l.e, f.l.h);
    at(q('head'), f.head);
    at(svg.querySelector('[data-load]'), f.r.h); at(svg.querySelector('[data-load2]'), f.l.h);
    return f;
  }
  const j = solve(pose);
  place(q('thigh'), j.hip, j.knee); place(q('shank'), j.knee, j.ankle); place(q('foot'), j.heel, j.toe);
  place(q('thigh2'), j.hip, j.knee2); place(q('shank2'), j.knee2, j.ankle2);
  const footBack = { x: j.ankle2.x + (j.toe.x - j.ankle.x), y: j.ankle2.y + (j.toe.y - j.ankle.y) };
  place(q('foot2'), { x: j.ankle2.x - (j.ankle.x - j.heel.x), y: j.ankle2.y - (j.ankle.y - j.heel.y) }, footBack);
  place(q('trunk'), j.hip, j.shoulder); at(q('head'), j.head);
  place(q('upper'), j.shoulder, j.elbow); place(q('fore'), j.elbow, j.hand);
  place(q('upper2'), j.shoulder, j.elbow2); place(q('fore2'), j.elbow2, j.hand2);
  if (load && LOAD[load]) {
    const l = LOAD[load](j);
    at(svg.querySelector('[data-load]'), l);
    if (l.cable) stretch(svg.querySelector('[data-cable]'), { x: l.cable[0], y: l.cable[1] }, l);
  }
  return j;
}

export function resolveSim(sim) {
  if (!sim) return null;
  const pattern = PATTERNS[sim.pattern];
  if (!pattern) return null;
  const variant = sim.load === 'goblet' || sim.load === 'barbell-front' || sim.load === 'none' ? sim.load : null;
  const load = variant === 'goblet' ? 'goblet' : variant === 'barbell-front' ? 'barbell-front' : variant === 'none' ? null
    : sim.load === 'dumbbell' ? (pattern.load === 'barbell-hands' ? 'dumbbells-hands' : pattern.load) : pattern.load;
  return { pattern, variant, load };
}

// One player per exercise view. Animates with requestAnimationFrame; frozen (static frame) when motion is low.
// Fits the viewBox to everything the figure touches over one cycle, so every movement fills the frame.
export function fitBox(pattern, variant) {
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const pose = poseAt(pattern, i / 12, variant);
    if (pattern.view === 'front') { const f = solveFront(pose); pts.push(f.head, f.r.h, f.l.h, { x: f.hip.x, y: f.floor }); }
    else { const j = solve(pose); pts.push(j.head, j.hand, j.hand2, j.toe, j.heel, j.ankle2, j.knee, j.hip, j.shoulder); }
  }
  if (pattern.props?.includes('floor')) pts.push({ x: pts[0].x, y: 388 });
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  let x0 = Math.min(...xs) - 26, x1 = Math.max(...xs) + 26, y0 = Math.min(...ys) - 26, y1 = Math.max(...ys) + 8;
  const w = x1 - x0, h = y1 - y0, want = 0.8;
  if (w / h < want) { const add = (h * want - w) / 2; x0 -= add; x1 += add; } else { const add = (w / want - h); y0 -= add; }
  return `${x0.toFixed(0)} ${y0.toFixed(0)} ${(x1 - x0).toFixed(0)} ${(y1 - y0).toFixed(0)}`;
}

export function createPlayer(host, sim, { onPhase, animate = true } = {}) {
  const r = resolveSim(sim);
  if (!r) return null;
  host.innerHTML = figureMarkup(r.pattern, { load: r.load });
  const svg = host.querySelector('svg');
  svg.setAttribute('viewBox', fitBox(r.pattern, r.variant));
  const seconds = cycleSeconds(r.pattern);
  let raf = 0, playing = false, start = 0, progress = 0, lastPhase = null;
  const render = (p, direct = null) => {
    progress = p;
    const t = direct ?? patternTime(r.pattern, p);
    drawPose(svg, r.pattern, poseAt(r.pattern, t, r.variant), r.load);
    const phase = phaseAt(r.pattern, t);
    if (phase !== lastPhase) { lastPhase = phase; onPhase?.(phase.kind); }
  };
  const frame = now => {
    if (!playing) return;
    render(((now - start) / 1000 / seconds) % 1);
    raf = requestAnimationFrame(frame);
  };
  const api = {
    play() { if (playing || !animate) return; playing = true; start = performance.now() - progress * seconds * 1000; raf = requestAnimationFrame(frame); },
    pause() { playing = false; cancelAnimationFrame(raf); },
    seek(p) { api.pause(); render(p); },
    seekTime(t) { api.pause(); render(progress, t); },
    get playing() { return playing; },
    destroy() { api.pause(); host.innerHTML = ''; },
    pattern: r.pattern,
  };
  render(0);
  return api;
}
