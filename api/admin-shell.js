// Serves the admin sign-in page and panel. Reached only through middleware.js, which rewrites the secret
// ADMIN_PATH here and adds a header derived from it; any other request gets 404. The panel code (app.js)
// is sent only to a caller the `admin` Edge Function accepts as a signed-in, TOTP-verified admin.
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const DIST = process.env.ADMIN_DIST_DIR ? `${process.env.ADMIN_DIST_DIR.replace(/\/$/, '')}/` : new URL('../admin-dist/', import.meta.url);
export const shellKey = secret => createHash('sha256').update(`forgefit-admin-shell:${secret}`).digest('hex');
export const adminSecret = () => (process.env.ADMIN_PATH || '').replace(/^\/+|\/+$/g, '');

const HTML = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">'
  + '<meta name="robots" content="noindex, nofollow"><title>ForgeFit</title><script type="module" src="./login.js"></script></head>'
  + '<body><main id="admin" class="admin"></main></body></html>';

const headers = (type, supabase) => ({
  'Content-Type': type, 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': `default-src 'none'; script-src 'self' blob:; style-src 'unsafe-inline'; img-src data:; connect-src 'self' ${supabase}; form-action 'none'; frame-ancestors 'none'; base-uri 'none'`,
});
const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
const file = name => readFile(typeof DIST === 'string' ? `${DIST}${name}` : new URL(name, DIST));

export async function GET(request) {
  const secret = adminSecret();
  if (secret.length < 16 || request.headers.get('x-ff-admin-shell') !== shellKey(secret)) return notFound();
  const part = new URL(request.url).searchParams.get('p') ?? '';
  const supabase = process.env.VITE_SUPABASE_URL || '';
  if (part === '') return new Response(HTML, { headers: headers('text/html; charset=utf-8', supabase) });
  if (part === 'login.js') return new Response(await file('login.js'), { headers: headers('text/javascript; charset=utf-8', supabase) });
  if (part === 'app.js') {
    const auth = request.headers.get('authorization') || '';
    if (!/^Bearer \S+$/.test(auth) || !supabase) return notFound();
    const check = await fetch(`${supabase}/functions/v1/admin`, {
      method: 'POST', body: JSON.stringify({ action: 'whoami' }),
      headers: { Authorization: auth, apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '', 'Content-Type': 'application/json' },
    }).catch(() => null);
    if (!check?.ok) return notFound();
    return new Response(await file('app.js'), { headers: headers('text/javascript; charset=utf-8', supabase) });
  }
  return notFound();
}
export const POST = () => notFound();
