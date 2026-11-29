// Verifies the signed entitlement token issued by supabase/functions/entitlement.
// Format: "ff1.<base64url(payload JSON)>.<base64url(Ed25519 signature over 'ff1.<payload>')>".

const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const fromB64url = s => fromB64(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));

export async function verifyToken(token, publicKeyB64, { now = Date.now(), sub } = {}) {
  try {
    const parts = typeof token === 'string' ? token.split('.') : [];
    if (parts.length !== 3 || parts[0] !== 'ff1' || !publicKeyB64) return { ok: false, reason: 'malformed' };
    const key = await crypto.subtle.importKey('raw', fromB64(publicKeyB64), { name: 'Ed25519' }, false, ['verify']);
    const signed = await crypto.subtle.verify({ name: 'Ed25519' }, key, fromB64url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    if (!signed) return { ok: false, reason: 'signature' };
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(parts[1])));
    if (payload.v !== 1 || typeof payload.exp !== 'number') return { ok: false, reason: 'malformed' };
    if (sub && payload.sub !== sub) return { ok: false, reason: 'subject' };
    if (payload.exp * 1000 <= now) return { ok: false, reason: 'expired' };
    return { ok: true, payload };
  } catch {
    return { ok: false, reason: 'malformed' };
  }
}

// What the rest of the app needs to know. Anything invalid means the free plan.
export function entitlementFrom(result) {
  if (!result?.ok) return null;
  const p = result.payload;
  return {
    plan: p.plan, lifetime: Boolean(p.lifetime), expiresAt: p.exp * 1000, periodEnd: p.periodEnd ?? null,
    graceUntil: p.graceUntil ?? null, renews: Boolean(p.renews), method: p.method ?? null,
  };
}
