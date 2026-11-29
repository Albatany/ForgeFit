import { describe, it, expect, beforeAll } from 'vitest';
import { verifyToken, entitlementFrom } from '../../src/cloud/token.js';

const b64 = bytes => Buffer.from(bytes).toString('base64');
const b64url = bytes => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
let pair, publicKey;

// Signs exactly the way supabase/functions/entitlement does.
async function sign(payload, key = pair.privateKey) {
  const body = `ff1.${b64url(new TextEncoder().encode(JSON.stringify(payload)))}`;
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, key, new TextEncoder().encode(body)));
  return `${body}.${b64url(sig)}`;
}
const NOW = Date.parse('2026-11-29T12:00:00Z');
const base = { v: 1, sub: 'user-a', plan: 'plus', lifetime: false, periodEnd: '2026-12-29T00:00:00Z', graceUntil: null, iat: NOW / 1000 - 60, exp: NOW / 1000 + 86400 };

beforeAll(async () => {
  pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  publicKey = b64(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
});

describe('entitlement token', () => {
  it('accepts a valid token for the linked account', async () => {
    const r = await verifyToken(await sign(base), publicKey, { now: NOW, sub: 'user-a' });
    expect(r).toMatchObject({ ok: true, payload: { plan: 'plus' } });
    expect(entitlementFrom(r)).toEqual({ plan: 'plus', lifetime: false, expiresAt: base.exp * 1000, periodEnd: base.periodEnd, graceUntil: null, renews: false, method: null });
  });

  it('rejects a token whose payload was edited', async () => {
    const token = await sign(base);
    const [h, , s] = token.split('.');
    const forged = `${h}.${b64url(new TextEncoder().encode(JSON.stringify({ ...base, plan: 'pro', lifetime: true })))}.${s}`;
    expect(await verifyToken(forged, publicKey, { now: NOW, sub: 'user-a' })).toEqual({ ok: false, reason: 'signature' });
  });

  it('rejects a token signed by another key', async () => {
    const other = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
    expect((await verifyToken(await sign(base, other.privateKey), publicKey, { now: NOW, sub: 'user-a' })).reason).toBe('signature');
  });

  it('rejects an expired token and one for a different account', async () => {
    expect((await verifyToken(await sign({ ...base, exp: NOW / 1000 - 1 }), publicKey, { now: NOW, sub: 'user-a' })).reason).toBe('expired');
    expect((await verifyToken(await sign(base), publicKey, { now: NOW, sub: 'user-b' })).reason).toBe('subject');
  });

  it('rejects garbage without throwing', async () => {
    for (const bad of ['', 'ff1.x', 'ff2.a.b', 'ff1.!!.??', null]) {
      expect((await verifyToken(bad, publicKey, { now: NOW, sub: 'user-a' })).ok).toBe(false);
    }
    expect((await verifyToken(await sign(base), '', { now: NOW, sub: 'user-a' })).ok).toBe(false);
  });

  it('maps an invalid result to no entitlement (free)', () => {
    expect(entitlementFrom({ ok: false, reason: 'expired' })).toBeNull();
  });
});
