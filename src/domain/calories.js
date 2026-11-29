// Energy estimates. Every number is a range and every rule is documented in docs/science.md.
// Pure functions: no dates from the clock, no storage.

const round = Math.round;
const MPH = 1.609344;

export const ageFrom = (birthYear, today) => (birthYear ? Number(today.slice(0, 4)) - Number(birthYear) : null);

// Mifflin-St Jeor (1990) by default; Katch-McArdle when body fat is known. +/-10% reflects that Mifflin predicted
// resting energy within 10% for most, not all, adults in the Frankenfield 2005 systematic review.
export function bmr({ sex = null, weightKg, heightCm, age, bodyFatPct } = {}) {
  if (weightKg && bodyFatPct) {
    const kcal = 370 + 21.6 * weightKg * (1 - bodyFatPct / 100);
    return { kcal, range: [round(kcal * 0.9), round(kcal * 1.1)], formula: 'katch-mcardle', notes: [], missing: [] };
  }
  const missing = [['weightKg', weightKg], ['heightCm', heightCm], ['age', age]].filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) return { kcal: null, range: null, formula: null, notes: [], missing };
  const constant = sex === 'male' ? 5 : sex === 'female' ? -161 : -78;
  const kcal = 10 * weightKg + 6.25 * heightCm - 5 * age + constant;
  return { kcal, range: [round(kcal * 0.9), round(kcal * 1.1)], formula: 'mifflin-st-jeor', notes: sex ? [] : ['sexUnknown'], missing: [] };
}

// Multipliers for daily activity outside planned training (exercise is added separately from logged sessions).
// Conventional activity factors; low-quality evidence, so each level is a range.
export const NEAT = { sedentary: [1.2, 1.3], light: [1.35, 1.45], moderate: [1.5, 1.6], active: [1.65, 1.8], very_active: [1.85, 2.0] };

// 2024 Adult Compendium of Physical Activities (Herrmann et al., 2024). Speed tables are [mph, MET, code].
const RUN = [[4.1, 6.5, '12028'], [4.55, 7.8, '12029'], [5.1, 8.5, '12030'], [5.65, 9.0, '12045'], [6.15, 9.3, '12050'], [6.7, 10.5, '12060'], [7, 11.0, '12070'], [7.5, 11.8, '12080'], [8, 12.0, '12090'], [8.6, 12.5, '12100'], [9, 13.0, '12110'], [9.45, 14.8, '12115'], [10, 14.8, '12120'], [11, 16.8, '12130'], [12, 18.5, '12132'], [13, 19.8, '12134'], [14, 23.0, '12135']];
const WALK = [[2.2, 2.8, '17152'], [2.5, 3.0, '17170'], [3.1, 3.8, '17190'], [3.7, 4.8, '17200'], [4.2, 5.5, '17220'], [4.7, 7.0, '17230'], [5.25, 8.5, '17231']];
const CYCLE = [[8, 4.0, '01010'], [10.95, 6.8, '01020'], [12.95, 8.0, '01030'], [14.95, 10.0, '01040'], [17.5, 12.0, '01050'], [21, 16.8, '01060']];
const codes = table => table.map(r => r[2]);

export const CARDIO = {
  walk: { speed: WALK, fallback: [3.0, 4.8], codes: codes(WALK), distance: true },
  run: { speed: RUN, fallback: [8.0, 8.0], codes: ['12150', ...codes(RUN)], distance: true },
  'cycle-outdoor': { speed: CYCLE, fallback: [6.8, 8.0], codes: ['01014', ...codes(CYCLE)], distance: true },
  'bike-stationary': { efforts: { light: [3.5, 5.0], moderate: [5.0, 6.8], vigorous: [6.8, 10.3] }, codes: ['01210', '01214', '01216', '01220', '01224', '01228', '01232'] },
  row: { efforts: { light: [5.0, 5.0], moderate: [5.0, 5.0], vigorous: [7.3, 11.0] }, codes: ['02071', '02070', '02073'], distance: true },
  elliptical: { efforts: { light: [5.0, 5.0], moderate: [5.0, 5.0], vigorous: [9.0, 9.0] }, codes: ['02048', '02049'] },
  stair: { fixed: [9.3, 9.3], codes: ['02065'] },
  'jump-rope': { fixed: [11.0, 11.0], codes: ['02068'] },
  swim: { efforts: { light: [5.8, 5.8], moderate: [5.8, 5.8], vigorous: [9.8, 9.8] }, codes: ['18240', '18230'], distance: true },
};
// Resistance training: 02054 (multiple exercises, 8-15 reps, 3.5 MET) to 02052 (squats/deadlifts, 5.0 MET).
export const STRENGTH_METS = [3.5, 5.0];

export function cardioMet({ activity, distanceKm, durationMinutes, effort = 'moderate' }) {
  const a = CARDIO[activity];
  if (!a) return null;
  if (a.fixed) return [...a.fixed];
  if (a.speed && distanceKm > 0 && durationMinutes > 0) {
    const mph = distanceKm / MPH / (durationMinutes / 60);
    let i = 0;
    a.speed.forEach((row, k) => { if (Math.abs(row[0] - mph) < Math.abs(a.speed[i][0] - mph)) i = k; });
    const lo = a.speed[Math.max(0, i - 1)][1], hi = a.speed[Math.min(a.speed.length - 1, i + 1)][1];
    return [Math.min(lo, a.speed[i][1]), Math.max(hi, a.speed[i][1])];
  }
  if (a.efforts) return [...(a.efforts[effort] || a.efforts.moderate)];
  return [...a.fallback];
}

// Gross kcal = MET x kg x hours. Net kcal (MET - 1) is what gets added to a day so resting energy is not counted twice.
export function sessionKcal(session, weightKg) {
  if (!weightKg || !session?.durationMinutes) return null;
  const cardio = session.cardio || [];
  const cardioMinutes = cardio.reduce((s, c) => s + Number(c.durationMinutes || 0), 0);
  const parts = cardio.map(c => ({ mets: cardioMet(c), hours: c.durationMinutes / 60 })).filter(p => p.mets);
  const strengthMinutes = (session.sets?.length ? Math.max(0, session.durationMinutes - cardioMinutes) : 0);
  if (strengthMinutes) parts.push({ mets: STRENGTH_METS, hours: strengthMinutes / 60 });
  if (!parts.length) return null;
  const sum = (idx, sub = 0) => parts.reduce((s, p) => s + (p.mets[idx] - sub) * weightKg * p.hours, 0);
  const mets = parts.length === 1 ? parts[0].mets : [Math.min(...parts.map(p => p.mets[0])), Math.max(...parts.map(p => p.mets[1]))];
  return { low: round(sum(0)), high: round(sum(1)), netLow: round(sum(0, 1)), netHigh: round(sum(1, 1)), mets };
}

const PROTEIN = { lose: [1.6, 2.2], gain: [1.6, 2.2], strength: [1.6, 2.2], maintain: [1.4, 2.0], general: [1.4, 2.0], endurance: [1.2, 1.6] };
const FLOORS = { female: 1200, male: 1500, null: 1350 };
const KCAL_PER_KG = 7700;

// Builds today's ranges from the profile, current weight and today's sessions. Applies safety rules before goals.
export function dailyTargets(profile, { weightKg, sessionsToday = [], today }) {
  const age = ageFrom(profile.birthYear, today);
  const b = bmr({ sex: profile.sex, weightKg, heightCm: profile.heightCm, age, bodyFatPct: profile.bodyFatPct });
  const missing = [...(weightKg ? [] : ['weightKg']), ...b.missing.filter(m => m !== 'weightKg')];
  if (!weightKg || !b.kcal) return { kcal: null, missing: [...new Set(missing)] };
  const notes = [...b.notes];
  const neat = NEAT[profile.activityLevel] || NEAT.moderate;
  const exercise = sessionsToday.map(s => sessionKcal(s, weightKg)).filter(Boolean);
  const exLow = exercise.reduce((s, e) => s + e.netLow, 0), exHigh = exercise.reduce((s, e) => s + e.netHigh, 0);
  const maint = { low: round(b.kcal * neat[0]) + exLow, high: round(b.kcal * neat[1]) + exHigh };
  const bmi = profile.heightCm ? weightKg / (profile.heightCm / 100) ** 2 : null;
  let goal = profile.goal || 'general';
  if (age !== null && age < 18) { notes.push('under18'); goal = 'maintain'; }
  else if (goal === 'lose' && bmi !== null && bmi < 18.5) { notes.push('lowBmi'); goal = 'maintain'; }
  let kcal = { ...maint };
  if (goal === 'lose') {
    const kgLow = 0.005 * weightKg, kgHigh = Math.min(0.01 * weightKg, 0.9);
    kcal = { low: maint.low - round((Math.min(kgHigh, 0.9) * KCAL_PER_KG) / 7), high: maint.high - round((Math.min(kgLow, kgHigh) * KCAL_PER_KG) / 7) };
  } else if (goal === 'gain') {
    kcal = { low: maint.low + round((0.0025 * weightKg * KCAL_PER_KG) / 7), high: maint.high + round((0.005 * weightKg * KCAL_PER_KG) / 7) };
  }
  const floor = FLOORS[profile.sex] ?? FLOORS.null;
  if (kcal.low < floor || kcal.high < floor) { notes.push('floor'); kcal = { low: Math.max(kcal.low, floor), high: Math.max(kcal.high, floor) }; }
  // Protein per kg uses a reference weight capped at BMI 27.5 so higher body fat does not inflate the target.
  const refWeight = bmi && bmi > 27.5 ? 27.5 * (profile.heightCm / 100) ** 2 : weightKg;
  const p = PROTEIN[goal] || PROTEIN.general;
  const proteinG = { low: round(p[0] * refWeight), high: round(p[1] * refWeight) };
  const fatG = { low: round((kcal.low * 0.2) / 9), high: round((kcal.high * 0.35) / 9) };
  const carbsG = { low: Math.max(0, round((kcal.low - proteinG.high * 4 - kcal.low * 0.35) / 4)), high: Math.max(0, round((kcal.high - proteinG.low * 4 - kcal.high * 0.2) / 4)) };
  const trainedHours = sessionsToday.reduce((s, x) => s + Number(x.durationMinutes || 0), 0) / 60;
  const baseWater = profile.sex === 'female' ? 2.0 : profile.sex === 'male' ? 2.5 : 2.25;
  const fluidL = { low: Math.round((baseWater + 0.5 * trainedHours) * 10) / 10, high: Math.round((baseWater + 1.0 * trainedHours) * 10) / 10 };
  return { kcal, maintenance: maint, bmr: b, proteinG, fatG, carbsG, fluidL, notes, goalApplied: goal, exercise: { low: exLow, high: exHigh }, missing: [] };
}
