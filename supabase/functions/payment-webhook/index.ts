// Receives provider events. Public URL (no user JWT): authenticity comes from the HMAC signature only.
// Each event is applied once (payment_events is unique per provider event id), so retries are safe.
import { adminClient, json, preflight } from '../_shared/http.ts';
import { verifyBody } from '../_shared/hmac.ts';

const PROVIDERS = ['mock-gateway', 'mock-store'];

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const raw = await req.text();
  if (raw.length > 16_384) return json({ error: 'too_large' }, 413);
  try {
    const admin = adminClient();
    const { data: secret, error: secretError } = await admin.rpc('ff_webhook_secret');
    if (secretError || !secret) throw secretError ?? new Error('missing secret');
    if (!(await verifyBody(secret, raw, req.headers.get('x-ff-signature')))) return json({ error: 'bad_signature' }, 401);
    let event: Record<string, unknown>;
    try { event = JSON.parse(raw); } catch { return json({ error: 'bad_json' }, 400); }
    const provider = String(event.provider ?? '');
    if (!PROVIDERS.includes(provider) || typeof event.id !== 'string' || typeof event.type !== 'string') return json({ error: 'bad_event' }, 400);
    // Sandbox only: a live event is refused before it can touch any table.
    if (event.sandbox !== true) return json({ error: 'live_events_not_accepted' }, 400);
    const { data: result, error } = await admin.rpc('ff_apply_payment_event', { p_provider: provider, p_event: event });
    if (error) throw error;
    return json({ received: true, result });
  } catch (err) {
    console.error('webhook failed', err instanceof Error ? err.message : err);
    return json({ error: 'server_error' }, 500);
  }
});
