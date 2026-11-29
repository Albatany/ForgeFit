import { cloudConfig, cloudEnabled } from './config.js';
import { openRepo } from '../data/registry.js';

// supabase-js loads only when a cloud feature is used, so the offline core stays small.
let lib = null;
let current = null;

// Session tokens live in the profile's own database: each local profile links its own cloud account,
// and deleting the profile deletes the session with it.
const profileStorage = repo => ({
  getItem: async key => (await repo.db.meta.get(`auth:${key}`))?.value ?? null,
  setItem: (key, value) => repo.db.meta.put({ key: `auth:${key}`, value }),
  removeItem: key => repo.db.meta.delete(`auth:${key}`),
});

export async function cloudClient(profileId) {
  if (!cloudEnabled()) throw new Error('Cloud is not configured in this build.');
  if (current?.profileId === profileId) return current.client;
  dropCloudClient();
  lib ||= await import('@supabase/supabase-js');
  const repo = await openRepo(profileId);
  const client = lib.createClient(cloudConfig.url, cloudConfig.key, {
    auth: { storage: profileStorage(repo), storageKey: `ff-auth-${profileId}`, flowType: 'implicit', detectSessionInUrl: false, persistSession: true, autoRefreshToken: true },
  });
  current = { profileId, client };
  return client;
}

export function dropCloudClient() {
  current?.client.auth.stopAutoRefresh();
  current = null;
}
