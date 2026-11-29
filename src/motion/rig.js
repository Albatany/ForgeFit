// Side-view stick rig. Angles are absolute, in degrees:
//   legs and trunk: measured from vertical-up at the lower joint (shank: ankle->knee, thigh: knee->hip, trunk: hip->shoulder);
//   arms: measured from vertical-down at the upper joint (upper: shoulder->elbow, fore: elbow->hand).
// Positive angles point forward (+x, the way the figure faces). SVG y grows downward.
export const SEG = { shank: 42, thigh: 44, trunk: 52, neck: 9, head: 11, upper: 30, fore: 28, foot: 24, heel: 6 };

const rad = d => (d * Math.PI) / 180;
const up = (a, len) => ({ x: Math.sin(rad(a)) * len, y: -Math.cos(rad(a)) * len });
const down = (a, len) => ({ x: Math.sin(rad(a)) * len, y: Math.cos(rad(a)) * len });
const add = (p, v, s = 1) => ({ x: p.x + v.x * s, y: p.y + v.y * s });

const DEFAULTS = { shank: 0, thigh: 0, trunk: 0, head: null, upper: 0, fore: 0, foot: 0, shank2: null, thigh2: null, upper2: null, fore2: null, foot2: null };

// Root types: feet (ankle fixed), toes (ball of foot fixed, heel may lift), hip, hands, knees.
export function solve({ root, a }) {
  const A = { ...DEFAULTS, ...a };
  const far = { shank: A.shank2 ?? A.shank, thigh: A.thigh2 ?? A.thigh, upper: A.upper2 ?? A.upper, fore: A.fore2 ?? A.fore, foot: A.foot2 ?? A.foot };
  let ankle, knee, hip, shoulder, elbow, hand;
  const r = { x: root.x, y: root.y };
  if (root.type === 'feet' || root.type === 'toes') {
    ankle = root.type === 'toes' ? add(r, { x: -Math.cos(rad(A.foot)) * SEG.foot, y: -Math.sin(rad(A.foot)) * SEG.foot }) : r;
    knee = add(ankle, up(A.shank, SEG.shank)); hip = add(knee, up(A.thigh, SEG.thigh));
    shoulder = add(hip, up(A.trunk, SEG.trunk));
  } else if (root.type === 'hip') {
    hip = r; knee = add(hip, up(A.thigh, SEG.thigh), -1); ankle = add(knee, up(A.shank, SEG.shank), -1);
    shoulder = add(hip, up(A.trunk, SEG.trunk));
  } else if (root.type === 'knees') {
    knee = r; ankle = add(knee, up(A.shank, SEG.shank), -1); hip = add(knee, up(A.thigh, SEG.thigh));
    shoulder = add(hip, up(A.trunk, SEG.trunk));
  } else if (root.type === 'hands') {
    hand = r; elbow = add(hand, down(A.fore, SEG.fore), -1); shoulder = add(elbow, down(A.upper, SEG.upper), -1);
    hip = add(shoulder, up(A.trunk, SEG.trunk), -1); knee = add(hip, up(A.thigh, SEG.thigh), -1); ankle = add(knee, up(A.shank, SEG.shank), -1);
  } else throw new Error(`unknown root ${root.type}`);
  if (!elbow) { elbow = add(shoulder, down(A.upper, SEG.upper)); hand = add(elbow, down(A.fore, SEG.fore)); }
  const headA = A.head ?? A.trunk;
  const neck = add(shoulder, up(headA, SEG.neck)), head = add(neck, up(headA, SEG.head));
  // Standing roots keep the foot on the floor (rotated by A.foot); other roots hold a neutral 90 degree ankle.
  const sv = up(A.shank, 1);
  const footDir = root.type === 'feet' || root.type === 'toes' ? { x: Math.cos(rad(A.foot)), y: Math.sin(rad(A.foot)) } : { x: -sv.y, y: sv.x };
  const toe = root.type === 'toes' ? r : add(ankle, footDir, SEG.foot - SEG.heel);
  const heel = add(ankle, footDir, -SEG.heel);
  // Far side limbs share the hip and shoulder.
  const knee2 = root.type === 'hip' || root.type === 'hands' ? add(hip, up(far.thigh, SEG.thigh), -1) : null;
  const leg2 = knee2 ? { knee: knee2, ankle: add(knee2, up(far.shank, SEG.shank), -1) } : (() => {
    // Standing roots: far leg shares the ankle unless its own angles are given (split stance).
    if (A.thigh2 === null && A.shank2 === null) return { knee, ankle };
    const k = add(hip, up(far.thigh, SEG.thigh), -1); return { knee: k, ankle: add(k, up(far.shank, SEG.shank), -1) };
  })();
  const elbow2 = add(shoulder, down(far.upper, SEG.upper)), hand2 = add(elbow2, down(far.fore, SEG.fore));
  return { ankle, knee, hip, shoulder, elbow, hand, neck, head, toe, heel, knee2: leg2.knee, ankle2: leg2.ankle, elbow2, hand2, a: A };
}

const angleAt = (p, a, b) => {
  const v1 = { x: a.x - p.x, y: a.y - p.y }, v2 = { x: b.x - p.x, y: b.y - p.y };
  const c = (v1.x * v2.x + v1.y * v2.y) / (Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y));
  return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
};
// Signed angle (degrees) from vector p->a to vector p->b. With SVG's y-down axis, a positive result means b lies clockwise of a on screen.
const signedBetween = (p, a, b) => {
  const v1 = { x: a.x - p.x, y: a.y - p.y }, v2 = { x: b.x - p.x, y: b.y - p.y };
  return (Math.atan2(v1.x * v2.y - v1.y * v2.x, v1.x * v2.x + v1.y * v2.y) * 180) / Math.PI;
};

// Joint angles in anatomical terms: 0 = straight/neutral, positive = flexion.
export function jointAngles(j) {
  return {
    knee: 180 - angleAt(j.knee, j.hip, j.ankle),
    knee2: 180 - angleAt(j.knee2, j.hip, j.ankle2),
    // Hip: 0 when thigh continues the trunk line; positive when the knee comes forward (toward +x facing).
    hip: (s => (s >= 0 ? 180 - s : -(180 + s)))(signedBetween(j.hip, j.shoulder, j.knee)),
    elbow: 180 - angleAt(j.elbow, j.shoulder, j.hand),
    elbow2: 180 - angleAt(j.elbow2, j.shoulder, j.hand2),
    // Shoulder: 0 with the arm along the trunk; positive when the elbow moves forward and up (flexion).
    shoulder: -signedBetween(j.shoulder, j.hip, j.elbow),
    ankle: angleAt(j.ankle, j.knee, j.toe),
  };
}

// Healthy-adult active range, rounded generously; anything outside means a keyframe is anatomically wrong.
export const LIMITS = { knee: [0, 155], knee2: [0, 155], hip: [-30, 140], elbow: [0, 155], elbow2: [0, 155], shoulder: [-70, 185], ankle: [50, 150] };
