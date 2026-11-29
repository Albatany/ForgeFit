// The admin panel's only door to data. Anyone who is not a signed-in admin gets 404, as if nothing were here.
// Admins also need a TOTP verification from the last 30 minutes (aal2 plus a recent "totp" entry in amr).
import { adminClient, caller, json, preflight, userClient } from '../_shared/http.ts';

const MFA_FRESH_SECONDS = 30 * 60;
const notFound = () => json({ error: 'not_found' }, 404);
const KNOWN = ['unknown_plan', 'lifetime_is_pro', 'bad_days', 'reason_required', 'unknown_user', 'bad_decision', 'not_held', 'unknown_payment'];

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return notFound();
  const claims = await caller(req, userClient(req));
  if (!claims) return notFound();
  const admin = adminClient();
  const { data: isAdmin } = await admin.rpc('ff_admin_is', { p_user: claims.sub });
  if (isAdmin !== true) return notFound();
  const totp = ((claims.amr as { method: string; timestamp: number }[]) ?? []).filter(a => a.method === 'totp').map(a => a.timestamp);
  const fresh = claims.aal === 'aal2' && totp.length && Date.now() / 1000 - Math.max(...totp) < MFA_FRESH_SECONDS;
  if (!fresh) return json({ error: 'mfa_required' }, 401);

  const body = await req.json().catch(() => ({}));
  const me = claims.sub;
  const page = Math.max(1, Math.min(1000, Number(body?.page) || 1));
  const rpc = async (fn: string, args: Record<string, unknown> = {}) => {
    const { data, error } = await admin.rpc(fn, args);
    if (error) throw error;
    return data;
  };
  try {
    switch (body?.action) {
      case 'whoami': return json({ ok: true, email: claims.email ?? null });
      case 'overview': return json(await rpc('ff_admin_overview'));
      case 'users': return json(await rpc('ff_admin_users', { p_query: String(body.query ?? '').slice(0, 100), p_page: page }));
      case 'held': return json(await rpc('ff_admin_held', { p_page: page }));
      case 'payments': return json(await rpc('ff_admin_payments', { p_page: page }));
      case 'audit': return json(await rpc('ff_admin_audit', { p_page: page }));
      case 'setPlan': return json(await rpc('ff_admin_set_plan', { p_admin: me, p_user: body.userId, p_plan: body.plan, p_days: body.days ?? null, p_lifetime: Boolean(body.lifetime), p_reason: String(body.reason ?? '').slice(0, 300) }) ?? { ok: true });
      case 'review': return json(await rpc('ff_admin_review', { p_admin: me, p_summary: body.id, p_decision: body.decision }) ?? { ok: true });
      case 'resetNickname': return json(await rpc('ff_admin_reset_nickname', { p_admin: me, p_user: body.userId, p_reason: String(body.reason ?? '').slice(0, 300) }) ?? { ok: true });
      case 'blocklist': return json(await rpc('ff_admin_blocklist', { p_admin: me, p_term: String(body.term ?? '').slice(0, 24), p_add: body.add !== false }));
      case 'refund': return json({ result: await rpc('ff_admin_refund', { p_admin: me, p_payment: body.paymentId }) });
      default: return json({ error: 'unknown_action' }, 400);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err);
    if (KNOWN.includes(message)) return json({ error: message }, 400);
    console.error('admin action failed', body?.action, message);
    return json({ error: 'server_error' }, 500);
  }
});
