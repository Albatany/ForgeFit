// Password step of the admin sign-in, with a lockout the normal sign-in does not have.
// Five failures for one email (or 20 from one network) in 15 minutes lock that email or network for 15 minutes.
// A correct password alone gives no admin access: the panel also needs a TOTP code (checked by `admin`).
import { adminClient, json, preflight } from '../_shared/http.ts';

const enc = new TextEncoder();
const hash = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(`forgefit-admin:${s}`)))].map(b => b.toString(16).padStart(2, '0')).join('');
const slow = () => new Promise(r => setTimeout(r, 400 + Math.random() * 300));
const publishable = () => { try { return JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')!).default; } catch { return Deno.env.get('SUPABASE_ANON_KEY')!; } };

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json({ error: 'not_found' }, 404);
  const body = await req.json().catch(() => ({}));
  const email = String(body?.email ?? '').trim().toLowerCase().slice(0, 254);
  const password = String(body?.password ?? '').slice(0, 200);
  if (!email || !password) return json({ error: 'invalid' }, 400);
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';
  const admin = adminClient();
  try {
    const [emailHash, ipHash] = await Promise.all([hash(email), hash(ip)]);
    const { data: gate, error: gateError } = await admin.rpc('ff_admin_login_gate', { p_email_hash: emailHash, p_ip_hash: ipHash });
    if (gateError) throw gateError;
    if (gate?.locked) return json({ error: 'locked', retryAfter: gate.retryAfter }, 429);

    const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/token?grant_type=password`, {
      method: 'POST', headers: { apikey: publishable(), 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
    });
    const session = res.ok ? await res.json() : null;
    const userId = session?.user?.id ?? null;
    const isAdmin = userId ? (await admin.rpc('ff_admin_is', { p_user: userId })).data === true : false;
    if (!isAdmin) {
      // Same answer for a wrong password and for a valid non-admin account.
      if (session?.access_token) await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/logout?scope=local`, { method: 'POST', headers: { apikey: publishable(), Authorization: `Bearer ${session.access_token}` } });
      await admin.rpc('ff_admin_login_record', { p_email_hash: emailHash, p_ip_hash: ipHash, p_success: false, p_user: null });
      await slow();
      return json({ error: 'invalid' }, 401);
    }
    await admin.rpc('ff_admin_login_record', { p_email_hash: emailHash, p_ip_hash: ipHash, p_success: true, p_user: userId });
    return json({ access_token: session.access_token, refresh_token: session.refresh_token, expires_at: session.expires_at });
  } catch (err) {
    console.error('admin login failed', err instanceof Error ? err.message : err);
    return json({ error: 'server_error' }, 500);
  }
});
