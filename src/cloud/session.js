// Everything the screens need from the cloud account. Local data never depends on any of it.
import { t } from '../i18n/index.js';
import { state } from '../app/state.js';
import { UserError } from '../app/errors.js';
import { updateProfileMeta, getSetting, setSetting } from '../data/registry.js';
import { exportProfile, importBackup } from '../data/backup.js';
import { cloudClient, dropCloudClient } from './client.js';
import { cloudConfig } from './config.js';
import { rememberPending, redirectUrl, clearPending } from './redirect.js';
import { verifyToken, entitlementFrom } from './token.js';
import { PLANS } from '../domain/entitlements.js';

const TOKEN = 'entitlementToken';
const KNOWN = ['invalid_credentials', 'email_not_confirmed', 'user_already_exists', 'email_exists', 'weak_password',
  'over_email_send_rate_limit', 'over_request_rate_limit', 'email_address_not_authorized', 'email_address_invalid', 'same_password', 'otp_expired'];

// Supabase errors become sentences the user can act on.
export function friendly(error) {
  if (!error) return null;
  const code = KNOWN.includes(error.code) ? error.code : (navigator.onLine === false ? 'offline' : 'generic');
  return new UserError(t(`account.errors.${code}`));
}
const check = error => { if (error) throw friendly(error); };
const client = () => cloudClient(state.profileId);
export const linked = () => Boolean(state.meta?.cloud?.userId);

async function link(user) {
  const cloud = { userId: user.id, email: user.email, linkedAt: new Date().toISOString() };
  await updateProfileMeta(state.profileId, { cloud });
  state.meta = { ...state.meta, cloud };
}

export async function signIn(email, password) {
  const { data, error } = await (await client()).auth.signInWithPassword({ email, password });
  check(error);
  await link(data.user);
  await refreshEntitlement();
}

export async function signUp(email, password) {
  rememberPending(state.profileId);
  const { data, error } = await (await client()).auth.signUp({ email, password, options: { emailRedirectTo: redirectUrl() } });
  check(error);
  if (data.session) { await link(data.user); await refreshEntitlement(); }
  return { needsConfirmation: !data.session };
}

export async function sendMagicLink(email) {
  rememberPending(state.profileId);
  check((await (await client()).auth.signInWithOtp({ email, options: { emailRedirectTo: redirectUrl() } })).error);
}

export async function sendPasswordReset(email) {
  rememberPending(state.profileId);
  check((await (await client()).auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() })).error);
}

export async function setNewPassword(password) {
  check((await (await client()).auth.updateUser({ password })).error);
}

// Finishes a sign-in that arrived through an email link (see redirect.js).
export async function completeEmailLink(handoff) {
  const { data, error } = await (await client()).auth.setSession({ access_token: handoff.access_token, refresh_token: handoff.refresh_token });
  check(error);
  await link(data.user);
  clearPending();
  await refreshEntitlement();
  return data.user;
}

// Signing out unlinks this profile from the account. Local training data is untouched.
export async function signOut() {
  try { if (linked()) await (await client()).auth.signOut({ scope: 'local' }); }
  finally {
    await state.repo?.db.meta.delete(TOKEN);
    await updateProfileMeta(state.profileId, { cloud: null });
    state.meta = { ...state.meta, cloud: null };
    state.entitlement = null;
    dropCloudClient();
  }
}

export async function deleteCloudAccount() {
  const { error } = await (await client()).functions.invoke('account', { body: { action: 'delete', confirm: 'DELETE' } });
  check(error);
  await signOut();
}

// ---------------------------------------------------------------- entitlement

async function publicKey() {
  return cloudConfig.entitlementKey || (await getSetting('entitlementPublicKey'));
}

// Offline and instant: reads the last signed token from this profile and checks it.
export async function loadEntitlement() {
  const userId = state.meta?.cloud?.userId;
  const row = userId ? await state.repo.db.meta.get(TOKEN) : null;
  state.entitlement = row ? entitlementFrom(await verifyToken(row.value, await publicKey(), { sub: userId })) : null;
  return state.entitlement;
}

// Online: asks the server for a fresh token. On any failure the cached token keeps working until it expires.
export async function refreshEntitlement() {
  if (!linked() || navigator.onLine === false) return loadEntitlement();
  const { repo, profileId } = state;
  const { data, error } = await (await client()).functions.invoke('entitlement', { method: 'POST' });
  if (error || !data?.token || state.profileId !== profileId) return loadEntitlement();
  // A build without a pinned key trusts the first key it sees and keeps it.
  if (!cloudConfig.entitlementKey && !(await getSetting('entitlementPublicKey'))) await setSetting('entitlementPublicKey', data.publicKey);
  await repo.db.meta.put({ key: TOKEN, value: data.token });
  return loadEntitlement();
}

// ---------------------------------------------------------------- account data export

export async function exportCloudData() {
  const c = await client();
  const uid = state.meta.cloud.userId;
  const [profile, entitlement, backups] = await Promise.all([
    c.from('profiles').select('nickname, avatar, leaderboard_opt_in, created_at, updated_at').eq('id', uid).maybeSingle(),
    c.from('entitlements').select('plan, lifetime, current_period_end, grace_until, source, updated_at').eq('user_id', uid).maybeSingle(),
    c.storage.from('backups').list(uid, { limit: 100 }),
  ]);
  for (const r of [profile, entitlement, backups]) check(r.error);
  return {
    app: 'ForgeFit', kind: 'cloud-account', exportedAt: new Date().toISOString(),
    account: { id: uid, email: state.meta.cloud.email }, profile: profile.data, entitlement: entitlement.data,
    backups: (backups.data || []).map(f => ({ name: f.name, createdAt: f.created_at, bytes: f.metadata?.size ?? null })),
  };
}

// ---------------------------------------------------------------- cloud backups

const backupLimit = () => PLANS.plans[state.entitlement?.plan]?.backupVersions ?? 0;
const folder = () => state.meta.cloud.userId;

export async function listCloudBackups() {
  const { data, error } = await (await client()).storage.from('backups').list(folder(), { limit: 100, sortBy: { column: 'name', order: 'desc' } });
  check(error);
  return (data || []).filter(f => f.name.endsWith('.json')).map(f => ({ name: f.name, createdAt: f.created_at, bytes: f.metadata?.size ?? null }));
}

// Keeps the newest versions the plan allows: the oldest goes first when the shelf is full.
export async function uploadCloudBackup() {
  const c = await client();
  const limit = backupLimit();
  if (!limit) throw new UserError(t('account.backupLocked'));
  const existing = await listCloudBackups();
  const extra = existing.slice(limit - 1);
  if (extra.length) check((await c.storage.from('backups').remove(extra.map(f => `${folder()}/${f.name}`))).error);
  const body = new Blob([JSON.stringify(await exportProfile(state.repo))], { type: 'application/json' });
  const name = `${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  check((await c.storage.from('backups').upload(`${folder()}/${name}`, body, { contentType: 'application/json', upsert: false })).error);
  return name;
}

// Restoring merges: records already on this device are kept, nothing local is deleted.
export async function restoreCloudBackup(name) {
  const { data, error } = await (await client()).storage.from('backups').download(`${folder()}/${name}`);
  check(error);
  return importBackup(state.repo, JSON.parse(await data.text()), { mode: 'merge' });
}

export async function deleteCloudBackup(name) {
  check((await (await client()).storage.from('backups').remove([`${folder()}/${name}`])).error);
}
