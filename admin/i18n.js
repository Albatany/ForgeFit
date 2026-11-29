import en from './locales/en.json';
import id from './locales/id.json';

const dict = (navigator.language || 'en').toLowerCase().startsWith('id') ? id : en;
const lookup = (d, key) => key.split('.').reduce((n, p) => (n == null ? undefined : n[p]), d);
export const lang = dict === id ? 'id' : 'en';
export const t = (key, vars = {}) => String(lookup(dict, key) ?? lookup(en, key) ?? key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
