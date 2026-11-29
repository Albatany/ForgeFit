// Original front/back body map. Regions are drawn for the left side of the figure and mirrored.
// Coordinates live in a 200 x 440 box with the midline at x = 100. The female figure narrows the
// shoulders and widens the hips by warping x; the muscle layout is shared so mappings stay identical.

const smooth = pts => {
  // Closed Catmull-Rom spline through the points, as cubic Beziers.
  const n = pts.length, p = i => pts[(i + n) % n];
  let d = `M${p(0)[0].toFixed(1)},${p(0)[1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const [x0, y0] = p(i - 1), [x1, y1] = p(i), [x2, y2] = p(i + 1), [x3, y3] = p(i + 2);
    d += `C${(x1 + (x2 - x0) / 6).toFixed(1)},${(y1 + (y2 - y0) / 6).toFixed(1)} ${(x2 - (x3 - x1) / 6).toFixed(1)},${(y2 - (y3 - y1) / 6).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  return `${d}Z`;
};

// Half outline from the top of the head down the left side to the feet and back up the inside leg.
const OUTLINE = [[100, 46], [92, 50], [91, 64], [78, 72], [60, 80], [48, 94], [44, 118], [42, 150], [38, 186], [34, 224], [36, 240], [44, 238], [50, 206], [54, 170], [58, 140], [62, 170], [62, 206], [58, 236], [58, 270], [62, 320], [64, 336], [64, 380], [68, 420], [86, 428], [90, 420], [86, 392], [88, 340], [92, 300], [96, 252], [100, 240]];

const FRONT = {
  neck: [[92, 58], [100, 60], [100, 72], [90, 70]],
  traps: [[90, 66], [100, 72], [86, 78], [70, 82], [78, 72]],
  shoulders: [[70, 82], [56, 86], [48, 102], [50, 116], [60, 112], [68, 98]],
  chest: [[98, 84], [80, 82], [66, 96], [64, 114], [76, 126], [98, 126]],
  biceps: [[50, 118], [46, 140], [48, 158], [56, 160], [60, 140], [60, 120]],
  forearms: [[46, 164], [42, 190], [40, 222], [48, 224], [54, 196], [56, 166]],
  abdominals: [[98, 130], [80, 130], [74, 150], [76, 186], [86, 206], [98, 208]],
  abductors: [[62, 206], [58, 226], [60, 248], [66, 236], [68, 212]],
  quadriceps: [[70, 214], [64, 240], [64, 280], [70, 318], [84, 322], [92, 290], [92, 250], [86, 222]],
  adductors: [[90, 226], [96, 236], [97, 266], [92, 290], [88, 262]],
  calves: [[68, 340], [66, 362], [70, 396], [76, 380], [76, 350]],
};
const BACK = {
  neck: [[92, 56], [100, 58], [100, 68], [90, 66]],
  traps: [[100, 62], [88, 66], [70, 82], [86, 92], [100, 116]],
  shoulders: [[70, 82], [56, 86], [48, 102], [50, 116], [60, 112], [68, 98]],
  'middle back': [[100, 96], [86, 94], [76, 104], [80, 126], [100, 140]],
  lats: [[76, 106], [66, 112], [64, 140], [74, 172], [90, 184], [98, 172], [98, 144], [82, 128]],
  'lower back': [[98, 176], [88, 186], [86, 206], [98, 212]],
  triceps: [[50, 118], [46, 140], [48, 158], [56, 160], [60, 140], [60, 120]],
  forearms: [[46, 164], [42, 190], [40, 222], [48, 224], [54, 196], [56, 166]],
  abductors: [[62, 206], [60, 222], [70, 226], [72, 210]],
  glutes: [[72, 210], [64, 228], [66, 258], [84, 266], [98, 258], [98, 218]],
  hamstrings: [[66, 264], [64, 290], [70, 326], [82, 330], [92, 300], [92, 268]],
  calves: [[68, 340], [64, 362], [70, 396], [84, 394], [88, 362], [84, 338]],
};

const warp = (sex, [x, y]) => {
  if (sex !== 'female') return [x, y];
  const k = y < 150 ? 0.92 : y < 200 ? 0.92 + (y - 150) * 0.0028 : y < 280 ? 1.06 : 1.03;
  return [100 - (100 - x) * k, y];
};
const shape = (sex, pts) => smooth(pts.map(p => warp(sex, p)));
const mirrored = (cls, d, extra = '') => `<path class="${cls}" d="${d}"${extra}/><path class="${cls}" d="${d}" transform="translate(200 0) scale(-1 1)"${extra}/>`;

export function bodyFigure({ view = 'front', sex = 'male', primary = [], secondary = [], selected = null, label = '' } = {}) {
  const regions = view === 'front' ? FRONT : BACK;
  const parts = Object.entries(regions).map(([muscle, pts]) => {
    const state = primary.includes(muscle) ? ' primary' : secondary.includes(muscle) ? ' secondary' : '';
    const sel = selected === muscle ? ' selected' : '';
    return mirrored(`m${state}${sel}`, shape(sex, pts), ` data-muscle="${muscle}"`);
  }).join('');
  return `<svg class="body-fig" viewBox="0 0 200 440" role="img" aria-label="${label}"><g class="body-outline">${mirrored('o', shape(sex, OUTLINE))}<ellipse class="o" cx="100" cy="28" rx="15" ry="19"/></g>${parts}</svg>`;
}

export const REGIONS = { front: Object.keys(FRONT), back: Object.keys(BACK) };
