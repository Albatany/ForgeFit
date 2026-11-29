import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import middleware from '../../middleware.js';
import { GET, shellKey } from '../../api/admin-shell.js';

const SECRET = 'a1B2c3D4e5F6g7H8i9J0kLmN';
const req = (p, headers = {}) => new Request(`https://forgefit.example${p}`, { headers });

describe('admin routing middleware', () => {
  beforeEach(() => { process.env.ADMIN_PATH = SECRET; });
  afterEach(() => { delete process.env.ADMIN_PATH; });

  it('lets every normal request through', async () => {
    for (const p of ['/', '/index.html', '/admin', '/wp-admin/', `/${SECRET.slice(0, 10)}`]) {
      const res = await middleware(req(p));
      expect(res.headers.get('x-middleware-next'), p).toBe('1');
      expect(res.headers.get('x-middleware-rewrite'), p).toBeNull();
    }
  });

  it('adds the trailing slash, then rewrites the secret path to the shell with a derived header', async () => {
    const bare = await middleware(req(`/${SECRET}`));
    expect(bare.status).toBe(308);
    const res = await middleware(req(`/${SECRET}/login.js`));
    const target = new URL(res.headers.get('x-middleware-rewrite'));
    expect(target.pathname).toBe('/api/admin-shell');
    expect(target.searchParams.get('p')).toBe('login.js');
    expect(res.headers.get('x-middleware-override-headers')).toContain('x-ff-admin-shell');
    expect(res.headers.get('x-middleware-request-x-ff-admin-shell')).toBe(shellKey(SECRET));
  });

  it('answers 404 to anyone calling the shell directly', async () => {
    expect((await middleware(req('/api/admin-shell?p='))).status).toBe(404);
  });

  it('does nothing when ADMIN_PATH is unset or too short', async () => {
    process.env.ADMIN_PATH = 'short';
    expect((await middleware(req('/short/'))).headers.get('x-middleware-next')).toBe('1');
  });
});

describe('admin shell', () => {
  let dir;
  beforeEach(() => {
    process.env.ADMIN_PATH = SECRET;
    process.env.VITE_SUPABASE_URL = 'https://project.supabase.example';
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-admin-'));
    fs.writeFileSync(path.join(dir, 'login.js'), 'export const login = 1;');
    fs.writeFileSync(path.join(dir, 'app.js'), 'export const start = 1;');
    process.env.ADMIN_DIST_DIR = dir;
  });
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.ADMIN_PATH; delete process.env.ADMIN_DIST_DIR; });
  const shell = (p, extra = {}) => GET(req(`/api/admin-shell?p=${p}`, { 'x-ff-admin-shell': shellKey(SECRET), ...extra }));

  it('needs the header only the middleware can add', async () => {
    expect((await GET(req('/api/admin-shell?p='))).status).toBe(404);
    expect((await GET(req('/api/admin-shell?p=', { 'x-ff-admin-shell': 'guess' }))).status).toBe(404);
  });

  it('serves a login page that never names the secret path', async () => {
    const res = await shell('');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('./login.js');
    expect(html).not.toContain(SECRET);
    expect(res.headers.get('x-robots-tag')).toContain('noindex');
  });

  it('serves the panel only after the admin function accepts the caller', async () => {
    expect((await shell('app.js')).status).toBe(404);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"not_found"}', { status: 404 })));
    expect((await shell('app.js', { authorization: 'Bearer user-token' })).status).toBe(404);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"ok":true}', { status: 200 })));
    const ok = await shell('app.js', { authorization: 'Bearer admin-token' });
    expect(ok.status).toBe(200);
    expect(await ok.text()).toContain('start');
  });

  it('answers 404 for anything else under the path', async () => {
    expect((await shell('../.env')).status).toBe(404);
    expect((await shell('users')).status).toBe(404);
  });
});
