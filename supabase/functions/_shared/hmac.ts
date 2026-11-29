// Signature scheme shared by the sandbox provider and the webhook:
// header "x-ff-signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of '<t>.<raw body>'>".
const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const key = (secret: string) => crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);

export async function signBody(secret: string, body: string, t = Math.floor(Date.now() / 1000)) {
  const mac = hex(await crypto.subtle.sign('HMAC', await key(secret), enc.encode(`${t}.${body}`)));
  return `t=${t},v1=${mac}`;
}

// Constant-time comparison; rejects signatures older than five minutes (replay window).
export async function verifyBody(secret: string, body: string, header: string | null, toleranceSeconds = 300) {
  const parts = Object.fromEntries((header ?? '').split(',').map(p => p.trim().split('=')));
  const t = Number(parts.t);
  if (!parts.v1 || !Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > toleranceSeconds) return false;
  const expected = hex(await crypto.subtle.sign('HMAC', await key(secret), enc.encode(`${t}.${body}`)));
  if (expected.length !== parts.v1.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ parts.v1.charCodeAt(i);
  return diff === 0;
}
