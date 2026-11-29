// Leaderboard calls. Sessions are queued in the profile's outbox and sent when there is a connection,
// so logging a workout never waits on the network.
import { t } from '../i18n/index.js';
import { state } from '../app/state.js';
import { UserError } from '../app/errors.js';
import { updateProfileMeta } from '../data/registry.js';
import { cloudClient } from './client.js';
import { friendly, linked } from './session.js';
import { sessionSummary, countsForBoards } from '../domain/leaderboard.js';
import { addDays, todayLocal } from '../domain/stats.js';

const KNOWN = ['nickname_not_allowed', 'nickname_taken', 'nickname_shape', 'board_locked', 'not_opted_in', 'implausible', 'out_of_window', 'rate_limited'];
// These will never succeed on retry, so the queued item is dropped.
const FINAL = ['implausible', 'out_of_window', 'not_opted_in', 'removed'];
const client = () => cloudClient(state.profileId);
export const optedIn = () => linked() && Boolean(state.meta?.cloud?.optIn);

function fail(error) {
  if (!error) return;
  const code = error.code === '23505' ? 'nickname_taken' : error.code === '23514' ? 'nickname_shape' : error.message;
  throw KNOWN.includes(code) ? new UserError(t(`board.errors.${code}`)) : friendly(error);
}

async function remember(optIn) {
  const cloud = { ...state.meta.cloud, optIn };
  await updateProfileMeta(state.profileId, { cloud });
  state.meta = { ...state.meta, cloud };
}

export async function publicProfile() {
  const { data, error } = await (await client()).from('profiles').select('nickname, avatar, leaderboard_opt_in').eq('id', state.meta.cloud.userId).maybeSingle();
  fail(error);
  if (data && Boolean(data.leaderboard_opt_in) !== Boolean(state.meta.cloud.optIn)) await remember(data.leaderboard_opt_in);
  return data;
}

export async function savePublicProfile({ nickname, avatar, optIn }) {
  const { error } = await (await client()).from('profiles').update({ nickname: nickname || null, avatar, leaderboard_opt_in: optIn })
    .eq('id', state.meta.cloud.userId);
  fail(error);
  const joined = optIn && !state.meta.cloud.optIn;
  await remember(optIn);
  if (joined) await backfill();
}

// Sessions from the last 35 days count once you join (the server refuses anything older).
async function backfill() {
  const since = addDays(todayLocal(), -35);
  for (const s of state.sessions.filter(x => x.date >= since && countsForBoards(x))) await state.repo.outbox.add({ kind: 'lb-summary', payload: sessionSummary(s) });
  return flushOutbox();
}

export async function queueSession(id) {
  const session = state.sessions.find(s => s.id === id) || (await state.repo.sessions.get(id));
  if (countsForBoards(session) && optedIn()) { await state.repo.outbox.add({ kind: 'lb-summary', payload: sessionSummary(session) }); return flushOutbox(); }
  return null;
}

export async function queueDelete(id) {
  if (!linked()) return null;
  await state.repo.outbox.add({ kind: 'lb-delete', payload: { clientSessionId: String(id) } });
  return flushOutbox();
}

// Sends what is queued, oldest first. Stops at the first network problem and tries again later.
export async function flushOutbox() {
  if (!linked() || navigator.onLine === false) return { sent: 0, held: 0 };
  const { repo } = state;
  const c = await client();
  let sent = 0, held = 0;
  for (const item of await repo.outbox.list()) {
    let error = null, data = null;
    if (item.kind === 'lb-summary') {
      const p = item.payload;
      ({ data, error } = await c.rpc('submit_session_summary', { p_client_id: p.clientSessionId, p_day: p.day, p_volume: p.volumeKg, p_sets: p.sets, p_duration: p.durationMin, p_cardio: p.cardioMin }));
    } else if (item.kind === 'lb-delete') {
      ({ error } = await c.from('session_summaries').delete().eq('user_id', state.meta.cloud.userId).eq('client_session_id', item.payload.clientSessionId));
    }
    if (error && !FINAL.includes(error.message)) break;
    await repo.outbox.remove(item.id);
    if (!error) { sent += 1; if (data === 'held') held += 1; }
  }
  return { sent, held };
}

export async function board(boardId, start, page = 1) {
  const c = await client();
  const [rows, me] = await Promise.all([
    c.rpc('leaderboard', { p_board: boardId, p_start: start, p_page: page }),
    c.rpc('leaderboard_me', { p_board: boardId, p_start: start }),
  ]);
  fail(rows.error);
  fail(me.error);
  return { rows: rows.data || [], me: me.data?.[0] || null };
}

export async function stopSharing() {
  const { error } = await (await client()).from('profiles').update({ leaderboard_opt_in: false }).eq('id', state.meta.cloud.userId);
  fail(error);
  await remember(false);
}

export async function removeMyEntries() {
  const { error } = await (await client()).from('session_summaries').delete().eq('user_id', state.meta.cloud.userId);
  fail(error);
}
