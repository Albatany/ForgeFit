// Issues a signed entitlement token for the signed-in user.
// Token: "ff1.<base64url(payload)>.<base64url(Ed25519 signature over 'ff1.<payload>')>".
// The app verifies it with the public key and trusts it offline until `exp` (at most 14 days after issue).
import { adminClient, b64, b64url, caller, fromB64, json, preflight, userClient } from '../_shared/http.ts';

const OFFLINE_GRACE_DAYS = 14; // config/plans.json offlineGraceDays
const DAY = 86_400;
let cached: { key: CryptoKey; publicKey: string } | null = null;

async function signingKey(): Promise<{ key: CryptoKey; publicKey: string }> {
  if (cached) return cached;
  const admin = adminClient();
  const { data, error } = await admin.rpc('ff_entitlement_key');
  if (error) throw error;
  if (data?.private && data?.public) {
    const key = await crypto.subtle.importKey('pkcs8', fromB64(data.private), { name: 'Ed25519' }, false, ['sign']);
    return (cached = { key, publicKey: data.public });
  }
  // First call ever: make the key pair here so the private half never leaves Supabase.
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']) as CryptoKeyPair;
  const priv = b64(new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey)));
  const pub = b64(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
  const { data: stored, error: storeError } = await admin.rpc('ff_store_entitlement_key', { p_private: priv, p_public: pub });
  if (storeError) throw storeError;
  if (stored !== pub) return signingKey(); // another call won the race; use the stored pair
  return (cached = { key: pair.privateKey, publicKey: pub });
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST' && req.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
  try {
    const client = userClient(req);
    const claims = await caller(req, client);
    if (!claims) return json({ error: 'unauthorized' }, 401);
    const { data: rows, error } = await client.rpc('my_entitlement');
    if (error) throw error;
    const row = rows?.[0] ?? { effective_plan: 'free', lifetime: false, current_period_end: null, grace_until: null };
    const iat = Math.floor(Date.now() / 1000);
    const paidUntil = [row.current_period_end, row.grace_until].filter(Boolean).map(d => Math.floor(Date.parse(d) / 1000));
    const offline = iat + OFFLINE_GRACE_DAYS * DAY;
    // A subscription token never outlives the paid period; lifetime and free re-check every 14 days.
    const exp = row.effective_plan !== 'free' && !row.lifetime && paidUntil.length ? Math.min(offline, Math.max(...paidUntil)) : offline;
    const payload = {
      v: 1, sub: claims.sub, plan: row.effective_plan, lifetime: Boolean(row.lifetime),
      periodEnd: row.current_period_end, graceUntil: row.grace_until, renews: Boolean(row.auto_renew), method: row.method ?? null, iat, exp,
    };
    const { key, publicKey } = await signingKey();
    const body = `ff1.${b64url(new TextEncoder().encode(JSON.stringify(payload)))}`;
    const sig = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, key, new TextEncoder().encode(body)));
    return json({ token: `${body}.${b64url(sig)}`, publicKey });
  } catch (err) {
    console.error('entitlement failed', err instanceof Error ? err.message : err);
    return json({ error: 'server_error' }, 500);
  }
});
