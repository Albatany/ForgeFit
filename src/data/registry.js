import Dexie from 'dexie';
import { uuid } from './ids.js';
import { openProfileDb, profileDbName } from './profile-db.js';
import { createRepo, defaultProfile } from './repo.js';

// The registry knows which profiles exist; it never holds training data.
const registry = new Dexie('forgefit-registry');
registry.version(1).stores({ profiles: 'id, createdAt', settings: 'key' });

const open = new Map();

export const listProfiles = () => registry.profiles.orderBy('createdAt').toArray();
export const getProfileMeta = id => registry.profiles.get(id);
export const updateProfileMeta = (id, patch) => registry.profiles.update(id, patch);

export async function createProfile(input) {
  const id = uuid();
  const meta = { id, displayName: (input.displayName || '').trim(), avatar: input.avatar ?? 'mascot', createdAt: new Date().toISOString(), lastOpenedAt: null, pin: null, cloud: null };
  await registry.profiles.add(meta);
  const db = openProfileDb(id);
  await db.profile.put(defaultProfile(input));
  await db.meta.put({ key: 'schema', value: 1 });
  db.close();
  return meta;
}

export async function openRepo(profileId) {
  if (!(await registry.profiles.get(profileId))) throw new Error(`Unknown profile ${profileId}`);
  if (!open.has(profileId)) open.set(profileId, createRepo(openProfileDb(profileId)));
  return open.get(profileId);
}

export async function deleteProfile(profileId) {
  open.get(profileId)?.db.close();
  open.delete(profileId);
  await Dexie.delete(profileDbName(profileId));
  await registry.profiles.delete(profileId);
  if ((await getSetting('activeProfileId')) === profileId) await setSetting('activeProfileId', null);
}

export const getSetting = async key => (await registry.settings.get(key))?.value ?? null;
export const setSetting = (key, value) => registry.settings.put({ key, value });

export async function _resetForTests() {
  for (const p of await registry.profiles.toArray()) await deleteProfile(p.id);
  await registry.settings.clear();
}
