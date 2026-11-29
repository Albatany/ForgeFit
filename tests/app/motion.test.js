// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { countUp } from '../../src/ui/motion.js';

describe('count-up', () => {
  beforeEach(() => { document.body.innerHTML = '<span data-count="1234.5" data-digits="1">1,234.5</span>'; });
  it('count-up renders final value when motion is reduced', () => {
    document.documentElement.dataset.motion = 'low';
    const el = document.querySelector('span');
    countUp(el);
    expect(el.textContent).toBe('1,234.5');
  });
  it('starts from zero when motion is allowed', () => {
    document.documentElement.dataset.motion = 'full';
    const el = document.querySelector('span');
    countUp(el, { key: 'x' });
    expect(el.textContent).toBe('0');
  });
  it('runs once per key per app session', () => {
    document.documentElement.dataset.motion = 'full';
    const el = document.querySelector('span');
    countUp(el, { key: 'y' });
    el.textContent = '1,234.5';
    countUp(el, { key: 'y' });
    expect(el.textContent).toBe('1,234.5');
  });
});
