import { describe, it, expect } from 'vitest';
import { capabilities, simAllowed, boardAllowed, priceOf, defaultCurrency } from '../../src/domain/entitlements.js';

describe('capabilities from one entitlement', () => {
  it('no entitlement means Free', () => {
    expect(capabilities(null)).toMatchObject({ plan: 'free', sim2d: 'basic', cloudBackup: false, analyticsDays: 90 });
  });
  it('Plus unlocks every 2D simulation and backup; Pro adds 3D and longer backup history', () => {
    expect(capabilities({ plan: 'plus' })).toMatchObject({ sim2d: 'all', cloudBackup: true, backupVersions: 3, mode3d: false });
    expect(capabilities({ plan: 'pro' })).toMatchObject({ mode3d: true, backupVersions: 10, badge: 'pro' });
  });
  it('Lifetime is Pro forever with the founder badge', () => {
    expect(capabilities({ plan: 'pro', lifetime: true })).toMatchObject({ mode3d: true, badge: 'founder' });
  });
  it('safety information and export are free on every plan', () => {
    expect(capabilities(null).always).toEqual(expect.arrayContaining(['exerciseSafety', 'whyThisNumber', 'dataExport']));
  });
  it('simulation and board checks read capabilities, not plan names', () => {
    const free = capabilities(null), plus = capabilities({ plan: 'plus' });
    expect(simAllowed(free, { free: true, sim: {} })).toBe(true);
    expect(simAllowed(free, { sim: {} })).toBe(false);
    expect(simAllowed(plus, { sim: {} })).toBe(true);
    expect(boardAllowed(free, 'volume-week')).toBe(true);
    expect(boardAllowed(free, 'minutes-month')).toBe(false);
    expect(boardAllowed(plus, 'minutes-month')).toBe(true);
  });
  it('prices come from config, by currency', () => {
    expect(priceOf('pro-lifetime', 'IDR')).toBe(3750000);
    expect(priceOf('plus-yearly', 'USD')).toBe(150);
    expect(defaultCurrency('ID')).toBe('IDR');
    expect(defaultCurrency('US')).toBe('USD');
  });
});
