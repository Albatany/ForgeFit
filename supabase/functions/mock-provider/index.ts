// Stands in for a real payment provider in the sandbox. A real gateway would show its own payment page and
// later call our webhook; here the app asks this function to "settle" a test payment, and this function sends
// a signed event to payment-webhook over HTTP, exactly the way a provider would.
import { adminClient, caller, json, preflight, userClient } from '../_shared/http.ts';
import { signBody } from '../_shared/hmac.ts';

const OUTCOMES = ['paid', 'failed', 'expired'];

async function settle(admin: ReturnType<typeof adminClient>, payment: Record<string, unknown>, outcome: string) {
  const { data: secret, error } = await admin.rpc('ff_webhook_secret');
  if (error || !secret) throw error ?? new Error('missing secret');
  const event = {
    id: `evt_${crypto.randomUUID().replaceAll('-', '')}`, type: `payment.${outcome}`, provider: payment.provider,
    provider_ref: payment.provider_ref, amount: payment.amount, currency: payment.currency,
    occurred_at: new Date().toISOString(), sandbox: true,
  };
  const body = JSON.stringify(event);
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/payment-webhook`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-ff-signature': await signBody(secret, body) }, body,
  });
  return { status: res.status, ...(await res.json().catch(() => ({}))) };
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const claims = await caller(req, userClient(req));
  if (!claims) return json({ error: 'unauthorized' }, 401);
  const body = await req.json().catch(() => ({}));
  const admin = adminClient();
  try {
    if (body?.action === 'pay') {
      if (!OUTCOMES.includes(body.outcome)) return json({ error: 'unknown_outcome' }, 400);
      const { data: payment, error } = await admin.from('payments').select('id, provider, provider_ref, amount, currency, status, sandbox')
        .eq('id', String(body.paymentId ?? '')).eq('user_id', claims.sub).maybeSingle();
      if (error) throw error;
      if (!payment || !payment.sandbox) return json({ error: 'unknown_payment' }, 404);
      return json(await settle(admin, payment, body.outcome));
    }
    // Simulates the provider charging the next period of an auto-renewing subscription.
    if (body?.action === 'renew') {
      const { data: sub, error } = await admin.from('subscriptions').select('product_id, method, auto_renew')
        .eq('user_id', claims.sub).eq('status', 'active').maybeSingle();
      if (error) throw error;
      if (!sub?.auto_renew) return json({ error: 'nothing_to_renew' }, 400);
      const { data: last } = await admin.from('payments').select('currency').eq('user_id', claims.sub).eq('status', 'paid')
        .order('paid_at', { ascending: false }).limit(1).maybeSingle();
      const { data: checkout, error: checkoutError } = await admin.rpc('ff_create_checkout', {
        p_user: claims.sub, p_product: sub.product_id, p_currency: last?.currency ?? 'IDR', p_method: sub.method,
      });
      if (checkoutError) throw checkoutError;
      const { data: payment } = await admin.from('payments').select('id, provider, provider_ref, amount, currency').eq('id', checkout.paymentId).single();
      return json(await settle(admin, payment!, 'paid'));
    }
    return json({ error: 'unknown_action' }, 400);
  } catch (err) {
    console.error('mock provider failed', err instanceof Error ? err.message : err);
    return json({ error: 'server_error' }, 500);
  }
});
