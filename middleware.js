// Vercel Routing Middleware. Sends the secret admin path (env ADMIN_PATH, never in the repo or the client
// bundle) to api/admin-shell; every other request passes through untouched. Direct calls to the shell get 404.
import { next, rewrite } from '@vercel/functions';

export const config = { matcher: ['/((?!assets/|icons/|mascot/|sw\\.js$|manifest\\.webmanifest$).*)'] };

const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
const sha256 = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

export default async function middleware(request) {
  const url = new URL(request.url);
  if (url.pathname === '/api/admin-shell' || url.pathname.startsWith('/api/admin-shell/')) return notFound();
  const secret = (process.env.ADMIN_PATH || '').replace(/^\/+|\/+$/g, '');
  if (secret.length < 16) return next();
  const base = `/${secret}`;
  if (url.pathname === base) return Response.redirect(new URL(`${base}/`, url).toString(), 308);
  if (!url.pathname.startsWith(`${base}/`)) return next();
  const target = new URL('/api/admin-shell', url);
  target.searchParams.set('p', url.pathname.slice(base.length + 1));
  const headers = new Headers(request.headers);
  headers.set('x-ff-admin-shell', await sha256(`forgefit-admin-shell:${secret}`));
  return rewrite(target, { request: { headers } });
}
