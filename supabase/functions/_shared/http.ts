// Shared plumbing for ForgeFit Edge Functions: CORS, JSON replies, Supabase clients and the caller's identity.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.119.0';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

export const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } });
export const preflight = () => new Response('ok', { headers: CORS });

// New-style keys first; the legacy JWT keys keep working until they are retired.
const named = (env: string, legacy: string) => {
  const dict = Deno.env.get(env);
  if (dict) { try { return JSON.parse(dict).default as string; } catch { /* fall through */ } }
  return Deno.env.get(legacy)!;
};
const url = () => Deno.env.get('SUPABASE_URL')!;

export const adminClient = (): SupabaseClient =>
  createClient(url(), named('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false, autoRefreshToken: false } });

export const userClient = (req: Request): SupabaseClient =>
  createClient(url(), named('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY'), {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

// Verified claims of the signed-in caller, or null.
export async function caller(req: Request, client: SupabaseClient) {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await client.auth.getClaims(token);
  if (error || !data?.claims?.sub) return null;
  return data.claims as { sub: string; email?: string; aal?: string; role?: string; [k: string]: unknown };
}

export const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
export const fromB64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const b64url = (bytes: Uint8Array) => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
