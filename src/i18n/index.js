import en from './locales/en.json';
import id from './locales/id.json';

const dictionaries = { en, id };
export const locales = [
  { code: 'en', name: 'English' },
  { code: 'id', name: 'Bahasa Indonesia' },
];
let current = 'en';

const lookup = (dict, key) => key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), dict);
const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (match, name) => (vars && name in vars ? String(vars[name]) : match));

export function setLocale(code) {
  current = dictionaries[code] ? code : 'en';
  if (typeof document !== 'undefined') document.documentElement.lang = current;
  return current;
}
export const getLocale = () => current;

export function t(key, vars) {
  const text = lookup(dictionaries[current], key) ?? lookup(en, key);
  return typeof text === 'string' ? fill(text, vars) : key;
}

export function plural(key, count, vars = {}) {
  const category = new Intl.PluralRules(current).select(count);
  const forms = lookup(dictionaries[current], key) ?? lookup(en, key);
  const text = forms && (forms[category] ?? forms.other);
  return typeof text === 'string' ? fill(text, { count, ...vars }) : key;
}

// Arrays (e.g. motivation lines) with English fallback.
export function list(key) {
  const value = lookup(dictionaries[current], key) ?? lookup(en, key);
  return Array.isArray(value) ? value : [];
}
