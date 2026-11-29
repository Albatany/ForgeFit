import { describe, it, expect } from 'vitest';
import { renewalNotice } from '../../src/domain/renewal.js';

const NOW = Date.parse('2026-12-01T00:00:00Z');
const qris = { plan: 'plus', lifetime: false, renews: false, method: 'qris', periodEnd: '2026-12-03T00:00:00Z', graceUntil: '2026-12-06T00:00:00Z' };

describe('manual renewal notice', () => {
  it('reminds within three days of the end of a plan that will not renew itself', () => {
    expect(renewalNotice(qris, NOW)).toEqual({ kind: 'reminder', on: qris.periodEnd });
    expect(renewalNotice(qris, Date.parse('2026-11-29T00:00:00Z'))).toBeNull();
  });
  it('shows the grace period after the end date, then nothing', () => {
    expect(renewalNotice(qris, Date.parse('2026-12-04T00:00:00Z'))).toEqual({ kind: 'grace', until: qris.graceUntil });
    expect(renewalNotice(qris, Date.parse('2026-12-07T00:00:00Z'))).toBeNull();
  });
  it('stays quiet for auto-renewing, lifetime and free plans', () => {
    expect(renewalNotice({ ...qris, renews: true, method: 'card' }, NOW)).toBeNull();
    expect(renewalNotice({ plan: 'pro', lifetime: true, periodEnd: null }, NOW)).toBeNull();
    expect(renewalNotice(null, NOW)).toBeNull();
  });
});
