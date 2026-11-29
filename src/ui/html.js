import { t, getLocale } from '../i18n/index.js';
import { ILLUSTRATIONS } from './illustrations.js';

const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  dumbbell: '<path d="M4 8v8M7 5v14M17 5v14M20 8v8M7 12h10"/>',
  chart: '<path d="M4 4v16h16M8 15l4-5 4 2 5-8"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  book: '<path d="M12 6v15M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2Z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 3 2 2-1 3 2 3 3-1 2 3h3l1-3 3-1 2-3-2-2 1-3-2-3-3 1-2-3Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  back: '<path d="M19 12H5m5-5-5 5 5 5"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  flame: '<path d="M12 3c1 5 7 6 7 12a7 7 0 0 1-14 0c0-3 1-5 3-7 0 4 2 5 3 3 1-2 1-5 1-8Z"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  weight: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8a6 6 0 0 1 8 0l-4 4-4-4Z"/>',
  trophy: '<path d="M8 3h8v6a4 4 0 0 1-8 0ZM8 5H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4M12 13v6m-4 2h8"/>',
  bolt: '<path d="m13 2-9 12h7l-1 8 10-13h-8Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  edit: '<path d="m14 5 5 5M4 20l4-1L20 7a3 3 0 0 0-4-4L4 15Z"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
  logout: '<path d="M9 3H4v18h5M9 12h12m-4-4 4 4-4 4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  shield: '<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6Z"/><path d="m8 12 3 3 5-6"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c1-3.5 3.5-5 7-5s6 1.5 7 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .5 3.5 2 4 5"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  body: '<circle cx="12" cy="4.5" r="2.5"/><path d="M6 9h12M12 9v6m0 0-3 6m3-6 3 6M8 9l-2 5m10-5 2 5"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z"/>',
  play: '<path d="M7 4v16l13-8Z"/>',
  pause: '<path d="M8 4v16M16 4v16"/>',
  wifiOff: '<path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 12.5a10 10 0 0 1 5-2.7M14 9.8a10 10 0 0 1 5 2.7M12 20h.01"/>',
  run: '<circle cx="14" cy="4.5" r="2"/><path d="m6 21 3-6 3 2v4M9 15l2-6 4 2 3 1M11 9l-4 1-2 3"/>',
};

export const icon = (name, cls = 'icon') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${paths[name] || paths.dumbbell}</svg>`;
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const attr = esc;

export const num = (value, digits = 0) => new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(Number(value || 0));
const dayDate = day => new Date(`${day}T12:00:00`);
export const dateLabel = (day, opts = { month: 'short', day: 'numeric', year: 'numeric' }) => new Intl.DateTimeFormat(getLocale(), opts).format(dayDate(day));
export const weekdayShort = day => new Intl.DateTimeFormat(getLocale(), { weekday: 'short' }).format(dayDate(day));
export const weekdayLong = day => new Intl.DateTimeFormat(getLocale(), { weekday: 'long' }).format(dayDate(day));

export const button = (label, action, { icon: ic, variant = 'secondary', size = '', attrs = '', type = 'button' } = {}) =>
  `<button type="${type}" class="btn btn-${variant}${size ? ` btn-${size}` : ''}" ${action ? `data-action="${action}"` : ''} ${attrs}>${ic ? icon(ic) : ''}<span>${label}</span></button>`;
export const iconButton = (label, action, ic, attrs = '') =>
  `<button type="button" class="icon-btn" data-action="${action}" aria-label="${attr(label)}" ${attrs}>${icon(ic)}</button>`;

export const empty = ({ title, text, action, label, art = 'mascot' }) => `<div class="empty">
  ${art === 'mascot' ? mascot('sm') : ILLUSTRATIONS[art] ? `<div class="empty-art">${ILLUSTRATIONS[art]}</div>` : `<div class="empty-icon">${icon(art)}</div>`}
  <h3>${title}</h3><p>${text}</p>${action ? button(label, action, { variant: 'primary', icon: 'plus' }) : ''}</div>`;

const mascotSrc = n => new URL(`../assets/mascot/forgefit-mascot-${n}.webp`, import.meta.url).href;
export const mascot = (size = 'md', alt = '') => {
  const px = { sm: 96, md: 128, lg: 192 }[size] || 128;
  return `<img class="mascot mascot-${size}" src="${mascotSrc(256)}" srcset="${mascotSrc(128)} 128w, ${mascotSrc(256)} 256w, ${mascotSrc(512)} 512w" sizes="${px}px" width="${px}" height="${px}" alt="${attr(alt)}" loading="lazy" decoding="async">`;
};

export const field = ({ id, label, input, help = '', error = '' }) =>
  `<div class="field"><label for="${id}">${label}</label>${input}${help ? `<p class="help" id="${id}-help">${help}</p>` : ''}${error}</div>`;

export const stat = ({ label, value, digits = 0, unit = '', foot = '', ic = 'chart', display }) => `<section class="panel stat">
  <div class="stat-top"><h3>${label}</h3>${icon(ic)}</div>
  <p class="stat-value"><span class="num"${Number.isFinite(Number(value)) && display == null ? ` data-count="${Number(value)}" data-digits="${digits}"` : ''}>${display ?? num(value, digits)}</span>${unit ? `<span class="unit">${unit}</span>` : ''}</p>
  <p class="stat-foot">${foot}</p></section>`;

export const initials = name => String(name || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '?';
export const tr = t;
