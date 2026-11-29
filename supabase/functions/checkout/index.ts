// Starts a sandbox checkout or cancels auto-renewal for the signed-in user.
// Prices always come from the database; the request only names a product, currency and method.
import { adminClient, caller, json, preflight, userClient } from '../_shared/http.ts';

const KNOWN = ['unknown_product', 'unknown_currency', 'unknown_method', 'already_lifetime', 'cancel_first', 'too_many_checkouts', 'nothing_to_cancel'];

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const claims = await caller(req, userClient(req));
  if (!claims) return json({ error: 'unauthorized' }, 401);
  const body = await req.json().catch(() => ({}));
  const admin = adminClient();
  try {
    if (body?.action === 'create') {
      const { data, error } = await admin.rpc('ff_create_checkout', {
        p_user: claims.sub, p_product: String(body.productId ?? ''), p_currency: String(body.currency ?? ''), p_method: String(body.method ?? ''),
      });
      if (error) throw error;
      return json(data);
    }
    if (body?.action === 'cancel') {
      const { data, error } = await admin.rpc('ff_cancel_subscription', { p_user: claims.sub });
      if (error) throw error;
      return json(data);
    }
    return json({ error: 'unknown_action' }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : String((err as { message?: string })?.message ?? err);
    if (KNOWN.includes(message)) return json({ error: message }, 400);
    console.error('checkout failed', message);
    return json({ error: 'server_error' }, 500);
  }
});
