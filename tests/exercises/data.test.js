import { describe, it, expect } from 'vitest';
import data from '../../src/exercises/data/exercises.json';
import details from '../../src/exercises/data/details.json';
import { LEGACY_EXERCISES } from '../../src/exercises/legacy-map.js';
import en from '../../src/i18n/locales/en.json';

const MUSCLES = Object.keys(en.muscles);
const EQUIPMENT = Object.keys(en.equipment);
const { exercises } = data;

describe('exercise data', () => {
  it('every exercise has valid muscles and equipment', () => {
    const bad = exercises.filter(e => !e.primary.length || ![...e.primary, ...e.secondary].every(m => MUSCLES.includes(m)) || !EQUIPMENT.includes(e.equipment));
    expect(bad.map(e => e.slug)).toEqual([]);
  });
  it('no duplicate slugs or names', () => {
    const slugs = exercises.map(e => e.slug), names = exercises.map(e => e.name.en.toLowerCase());
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(names).size).toBe(names.length);
  });
  it('primary and secondary muscles do not overlap', () => {
    expect(exercises.filter(e => e.secondary.some(m => e.primary.includes(m))).map(e => e.slug)).toEqual([]);
  });
  it('verified exercises have steps, mistakes, safety and a source in both languages', () => {
    const verified = exercises.filter(e => e.status === 'verified');
    expect(verified.length).toBeGreaterThanOrEqual(39);
    for (const e of verified) {
      const d = details[e.slug];
      expect(d, e.slug).toBeTruthy();
      for (const lang of ['en', 'id']) {
        expect(d.steps[lang].length, `${e.slug} steps ${lang}`).toBeGreaterThanOrEqual(3);
        expect(d.mistakes[lang].length, `${e.slug} mistakes ${lang}`).toBeGreaterThanOrEqual(2);
        expect(d.safety.every(s => s[lang]), `${e.slug} safety ${lang}`).toBe(true);
        expect(d.breathing[lang], `${e.slug} breathing ${lang}`).toBeTruthy();
        expect(e.name[lang], `${e.slug} name ${lang}`).toBeTruthy();
      }
      expect(d.steps.en.length).toBe(d.steps.id.length);
      expect(d.sources.some(s => s.url.startsWith('https://exrx.net/') && s.covers.includes('muscles')), e.slug).toBe(true);
    }
  });
  it('every 1.x exercise id maps to a verified exercise', () => {
    for (const [id, slug] of Object.entries(LEGACY_EXERCISES)) {
      const e = exercises.find(x => x.slug === slug);
      expect(e?.status, `${id} -> ${slug}`).toBe('verified');
      expect(e.legacyId).toBe(Number(id));
    }
  });
  it('the Free plan has exactly 15 basic simulations', () => {
    expect(exercises.filter(e => e.free).length).toBe(15);
    expect(exercises.filter(e => e.free).every(e => e.sim)).toBe(true);
  });
  it('unverified exercises never claim a simulation or free status', () => {
    expect(exercises.filter(e => e.status === 'unverified' && (e.sim || e.free)).length).toBe(0);
  });
});
