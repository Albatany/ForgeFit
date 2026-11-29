import Dexie from 'dexie';

export const profileDbName = profileId => `forgefit-profile-${profileId}`;

// Each schema change adds a version with an upgrade; never edit an old version.
export function openProfileDb(profileId) {
  const db = new Dexie(profileDbName(profileId));
  db.version(1).stores({
    meta: 'key',
    profile: 'id',
    plans: 'id, updatedAt',
    sessions: 'id, date, kind',
    weights: 'id, &date',
    achievements: 'id',
    draft: 'id',
    outbox: 'id, createdAt',
  });
  return db;
}
