import { describe, it, expect } from 'vitest';
import { detectLowPower, resolveMotion } from '../../src/app/device.js';

describe('low-power motion', () => {
  const strong = { deviceMemory: 8, hardwareConcurrency: 8, webgl: true, reducedMotion: false };
  it('low power on when deviceMemory <= 2 or hardwareConcurrency <= 2 or no WebGL', () => {
    expect(detectLowPower(strong).auto).toBe(false);
    expect(detectLowPower({ ...strong, deviceMemory: 2 })).toEqual({ auto: true, reasons: ['memory'] });
    expect(detectLowPower({ ...strong, hardwareConcurrency: 2 }).reasons).toEqual(['cpu']);
    expect(detectLowPower({ ...strong, webgl: false }).reasons).toEqual(['webgl']);
  });
  it('unknown memory (Safari, Firefox) does not count as weak', () => {
    expect(detectLowPower({ ...strong, deviceMemory: undefined }).auto).toBe(false);
  });
  it('preference wins over detection, reduced motion always wins', () => {
    expect(resolveMotion('on', { ...strong, deviceMemory: 1 })).toBe('full');
    expect(resolveMotion('low', strong)).toBe('low');
    expect(resolveMotion('auto', { ...strong, deviceMemory: 1 })).toBe('low');
    expect(resolveMotion('auto', strong)).toBe('full');
    expect(resolveMotion('on', { ...strong, reducedMotion: true })).toBe('low');
  });
});
