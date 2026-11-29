// Account actions that need the server: deleting the cloud account and everything tied to it.
// Export does not live here: the app reads the user's own rows directly, under RLS.
import { adminClient, caller, json, preflight, userClient } from '../_shared/http.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return preflight();
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const claims = await caller(req, userClient(req));
    if (!claims) return json({ error: 'unauthorized' }, 401);
    const body = await req.json().catch(() => ({}));
    if (body?.action !== 'delete' || body?.confirm !== 'DELETE') return json({ error: 'confirmation_required' }, 400);

    const admin = adminClient();
    // Backups first: storage files are not removed by the database cascade.
    const folder = claims.sub;
    for (;;) {
      const { data: files, error } = await admin.storage.from('backups').list(folder, { limit: 100 });
      if (error) throw error;
      if (!files?.length) break;
      const { error: removeError } = await admin.storage.from('backups').remove(files.map(f => `${folder}/${f.name}`));
      if (removeError) throw removeError;
    }
    // Profile, entitlement and leaderboard rows cascade; payment records keep their history with the user removed.
    const { error } = await admin.auth.admin.deleteUser(claims.sub);
    if (error) throw error;
    return json({ deleted: true });
  } catch (err) {
    console.error('account delete failed', err instanceof Error ? err.message : err);
    return json({ error: 'server_error' }, 500);
  }
});
