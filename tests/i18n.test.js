import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';

// Test-only keys live here, not in the shipped locale files.
vi.mock('../src/i18n/locales/en.json', async importOriginal => ({
  default: { ...(await importOriginal()).default, test: { greeting: 'Hi, {name}.', onlyEnglish: 'Only in English', sets: { one: '{count} set', other: '{count} sets' } } },
}));
vi.mock('../src/i18n/locales/id.json', async importOriginal => ({ default: { ...(await importOriginal()).default, test: { greeting: 'Hai, {name}.' } } }));
import en from '../src/i18n/locales/en.json';
import id from '../src/i18n/locales/id.json';

const flat = (obj, prefix = '') => Object.entries(obj).flatMap(([k, v]) =>
  typeof v === 'object' ? flat(v, `${prefix}${k}.`) : [`${prefix}${k}`]);

// The setup file already loaded i18n with the real files; reload it so the mocks above apply.
let t, setLocale, getLocale, plural;
beforeAll(async () => {
  vi.resetModules();
  ({ t, setLocale, getLocale, plural } = await import('../src/i18n/index.js'));
});

describe('i18n', () => {
  beforeEach(() => setLocale('en'));

  it('t interpolates {name}', () => {
    expect(t('test.greeting', { name: 'Sam' })).toBe('Hi, Sam.');
  });

  it('i18n falls back to English for missing id keys', () => {
    setLocale('id');
    expect(getLocale()).toBe('id');
    expect(t('test.onlyEnglish')).toBe('Only in English');
  });

  it('returns the key when no locale has it', () => {
    expect(t('test.nope')).toBe('test.nope');
  });

  it('plural picks the CLDR category', () => {
    expect(plural('test.sets', 1)).toBe('1 set');
    expect(plural('test.sets', 3)).toBe('3 sets');
  });

  it('unknown locale falls back to English', () => {
    setLocale('xx');
    expect(getLocale()).toBe('en');
  });

  it('every key in en exists in id', () => {
    const idKeys = new Set(flat(id));
    const missing = flat(en).filter(k => !k.startsWith('test.') && !idKeys.has(k));
    expect(missing).toEqual([]);
  });
});

describe('i18n lists', () => {
  it('list returns arrays and falls back to English', async () => {
    const { list } = await import('../src/i18n/index.js');
    setLocale('en');
    expect(list('motivation').length).toBeGreaterThan(3);
    expect(list('nope')).toEqual([]);
  });
});
