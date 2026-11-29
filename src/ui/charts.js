import { esc, num, dateLabel } from './html.js';

// Bars grow with a scaleY transform from their baseline (transform-only motion).
export function barChart(data, { metric, label, aria }) {
  const max = Math.max(1, ...data.map(d => d[metric])), h = 140, w = 520;
  const ticks = [0, 0.5, 1].map(f => `<line class="grid" x1="40" x2="${w}" y1="${12 + h * (1 - f)}" y2="${12 + h * (1 - f)}"/><text class="tick" x="0" y="${16 + h * (1 - f)}">${metric === 'volume' ? `${num((max * f) / 1000, 1)}k` : num(max * f, 1)}</text>`).join('');
  const bars = data.map((d, i) => {
    const bh = (d[metric] / max) * h;
    return `<g class="bar-g" style="--i:${i}"><rect class="bar${i === data.length - 1 ? ' current' : ''}" x="${52 + i * 58}" y="${12 + h - bh}" width="34" height="${Math.max(bh, 0)}" rx="5"><title>${esc(label(d))}</title></rect></g>
      <text class="tick" text-anchor="middle" x="${69 + i * 58}" y="${h + 34}">${dateLabel(d.start, { month: 'short', day: 'numeric' })}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${h + 44}" role="img" aria-label="${esc(aria)}">${ticks}${bars}</svg>`;
}

export function lineChart(points, { aria, label }) {
  if (!points.length) return '';
  const values = points.map(p => p.value);
  const min = Math.min(...values) - 0.8, max = Math.max(...values) + 0.8;
  const first = Date.parse(`${points[0].date}T12:00:00Z`), span = Math.max(86400000, Date.parse(`${points.at(-1).date}T12:00:00Z`) - first);
  const xy = points.map(p => ({ x: 48 + ((Date.parse(`${p.date}T12:00:00Z`) - first) / span) * 460, y: 151 - ((p.value - min) / (max - min)) * 130, p }));
  const line = xy.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const grid = [0, 0.5, 1].map(f => `<line class="grid" x1="45" x2="515" y1="${21 + f * 130}" y2="${21 + f * 130}"/><text class="tick" x="0" y="${25 + f * 130}">${num(max - f * (max - min), 1)}</text>`).join('');
  return `<svg class="chart line-chart" viewBox="0 0 530 190" role="img" aria-label="${esc(aria)}">${grid}
    <polygon class="area" points="48,151 ${line} ${xy.at(-1).x.toFixed(1)},151"/><polyline class="line" points="${line}"/>
    ${xy.map(p => `<circle class="dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4"><title>${esc(label(p.p))}</title></circle>`).join('')}
    <text class="tick" x="45" y="177">${dateLabel(points[0].date)}</text>${points.length > 1 ? `<text class="tick" x="515" y="177" text-anchor="end">${dateLabel(points.at(-1).date)}</text>` : ''}</svg>`;
}

// Weekly goal as N arc segments, one per planned session; segments appear with opacity/scale only.
export function goalRing(done, goal) {
  const r = 50, c = 60, gap = goal > 1 ? 18 : 0, seg = 360 / goal;
  const arc = i => {
    const a0 = (i * seg + gap / 2 - 90) * Math.PI / 180, a1 = ((i + 1) * seg - gap / 2 - 90) * Math.PI / 180;
    const large = seg - gap > 180 ? 1 : 0;
    if (goal === 1) return `M ${c} ${c - r} A ${r} ${r} 0 1 1 ${c - 0.01} ${c - r}`;
    return `M ${(c + r * Math.cos(a0)).toFixed(2)} ${(c + r * Math.sin(a0)).toFixed(2)} A ${r} ${r} 0 ${large} 1 ${(c + r * Math.cos(a1)).toFixed(2)} ${(c + r * Math.sin(a1)).toFixed(2)}`;
  };
  return `<svg class="ring" viewBox="0 0 120 120" aria-hidden="true">${Array.from({ length: goal }, (_, i) =>
    `<path class="seg${i < done ? ' done' : ''}" style="--i:${i}" d="${arc(i)}"/>`).join('')}</svg>`;
}
