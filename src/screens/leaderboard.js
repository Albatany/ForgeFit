import { t, plural } from '../i18n/index.js';
import { esc, attr, icon, button, num, dateLabel } from '../ui/html.js';
import { state, caps } from '../app/state.js';
import { renderRoute, UserError } from '../app/app.js';
import { $, toast, confirmDialog, closeModal } from '../app/dom.js';
import { boardAllowed } from '../domain/entitlements.js';
import { BOARDS, boardPeriod, periodStart, shiftPeriod, todayUtc } from '../domain/leaderboard.js';
import { addDays } from '../domain/stats.js';
import { cloudEnabled } from '../cloud/config.js';
import { linked } from '../cloud/session.js';
import * as lb from '../cloud/leaderboard.js';

const AVATARS = ['dumbbell', 'flame', 'bolt', 'target', 'trophy', 'heart', 'run', 'weight'];
const ui = () => (state.ui.board ||= { id: 'volume-week', start: null, page: 1 });
const current = () => { const u = ui(); u.start ||= periodStart(u.id, todayUtc()); return u; };

function periodLabel(boardId, start) {
  if (boardPeriod(boardId) === 'month') return new Intl.DateTimeFormat(document.documentElement.lang || 'en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${start}T00:00:00Z`));
  const short = { month: 'short', day: 'numeric' };
  return t('board.weekOf', { from: dateLabel(start, short), to: dateLabel(addDays(start, 6), short) });
}

export const formatValue = (boardId, v) => (boardId === 'volume-week' ? `${num(v)} kg` : boardId === 'consistency' ? plural('board.days', Number(v)) : `${num(v)} min`);

function joinForm(profile = {}) {
  const avatar = profile.avatar || 'dumbbell';
  return `<form data-form="board-profile" class="board-join" novalidate>
    <div class="field"><label for="lb-nick">${t('board.nickname')}</label><input id="lb-nick" name="nickname" required minlength="3" maxlength="24" pattern="[A-Za-z0-9_.\\-]{3,24}" autocomplete="nickname" value="${attr(profile.nickname || '')}" aria-describedby="lb-nick-help"><p class="help" id="lb-nick-help">${t('board.nicknameHelp')}</p></div>
    <fieldset class="avatar-pick"><legend>${t('board.avatar')}</legend>${AVATARS.map(a => `<label><input type="radio" name="avatar" value="${a}"${a === avatar ? ' checked' : ''}><span class="avatar-chip" title="${attr(t(`board.avatars.${a}`))}">${icon(a)}<span class="sr-only">${t(`board.avatars.${a}`)}</span></span></label>`).join('')}</fieldset>
    <label class="check-row"><input type="checkbox" name="optIn" value="1"${profile.leaderboard_opt_in !== false ? ' checked' : ''}><span>${t('board.consent')}</span></label>
    <p class="form-error" role="alert"></p>
    <div class="actions"><button type="submit" class="btn btn-primary">${t('board.save')}</button></div></form>`;
}

export function render() {
  const head = `<header class="page-head"><div><h1>${t('board.title')}</h1><p class="lead">${t('board.lead')}</p></div></header>`;
  if (!cloudEnabled()) return `${head}<section class="panel"><p class="panel-text">${t('account.offText')}</p></section>`;
  if (!linked()) return `${head}<section class="panel"><h2>${t('board.signInTitle')}</h2><p class="panel-text">${t('board.signInText')}</p><a class="btn btn-primary" href="#account">${icon('user')}<span>${t('plans.signIn')}</span></a></section>`;
  if (!lb.optedIn()) {
    return `${head}<section class="panel" aria-labelledby="lb-join"><div class="panel-head"><div><h2 id="lb-join">${t('board.joinTitle')}</h2><p class="panel-sub">${t('board.joinLead')}</p></div></div>
      <ul class="bullets">${['shared', 'notShared', 'limits'].map(k => `<li>${t(`board.what.${k}`)}</li>`).join('')}</ul>
      <div id="lb-profile">${joinForm()}</div></section>`;
  }
  const u = current();
  const tabs = BOARDS.map(b => {
    const open = boardAllowed(caps(), b);
    return `<button type="button" data-action="board-pick" data-value="${b}" aria-pressed="${u.id === b}"${open ? '' : ` data-locked="1" aria-describedby="lb-locked"`}>${open ? '' : icon('lock')}${t(`board.boards.${b}`)}</button>`;
  }).join('');
  const isNow = u.start === periodStart(u.id, todayUtc());
  return `${head}
    <div class="board-controls">
      <div class="segmented" role="group" aria-label="${attr(t('board.pickAria'))}">${tabs}</div>
      <div class="period-nav">${button(t('board.prev'), 'board-period', { size: 'sm', variant: 'ghost', icon: 'back', attrs: 'data-step="-1"' })}
        <span class="period-label">${esc(isNow ? t(`board.this.${boardPeriod(u.id)}`) : periodLabel(u.id, u.start))}</span>
        ${button(t('board.next'), 'board-period', { size: 'sm', variant: 'ghost', attrs: `data-step="1"${isNow ? ' disabled' : ''}` })}</div>
    </div>
    <p class="sr-only" id="lb-locked">${t('board.lockedHint')}</p>
    <section class="panel board-panel" aria-labelledby="lb-h"><div class="panel-head"><div><h2 id="lb-h">${t(`board.boards.${u.id}`)}</h2><p class="panel-sub">${t(`board.explain.${u.id}`)}</p></div><span class="badge">${t('board.selfReported')}</span></div>
      <div id="board-me" aria-live="polite"></div>
      <ol class="board-list" id="board-list" aria-busy="true"><li class="muted">${t('common.loading')}</li></ol>
      <div id="board-more"></div></section>
    <section class="panel" aria-labelledby="lb-you"><div class="panel-head"><div><h2 id="lb-you">${t('board.youTitle')}</h2><p class="panel-sub">${t('board.youLead')}</p></div></div>
      <div class="actions">${button(t('board.editProfile'), 'board-edit', { icon: 'edit', size: 'sm' })}${button(t('board.stop'), 'board-stop', { size: 'sm', variant: 'ghost' })}${button(t('board.remove'), 'board-remove', { size: 'sm', variant: 'danger-ghost', icon: 'trash' })}</div>
      <div id="lb-profile"></div></section>
    <p class="footnote">${t('board.footnote')}</p>`;
}

const cacheKey = (id, start) => `lb:${id}:${start}`;
const row = (id, r) => `<li class="${r.is_me ? 'is-me' : ''}"><span class="rank num">${r.rank}</span><span class="avatar-chip" aria-hidden="true">${icon(r.avatar)}</span>
  <span class="who">${esc(r.nickname)}${r.is_me ? ` <small>${t('board.you')}</small>` : ''}</span><span class="value num">${esc(formatValue(id, r.value))}</span></li>`;

function paint(id, data, { page, offline, savedAt } = {}) {
  const list = $('#board-list');
  if (!list) return;
  const rows = data.rows.map(r => row(id, r)).join('');
  if (page > 1) list.insertAdjacentHTML('beforeend', rows);
  else list.innerHTML = rows || `<li class="muted">${t('board.empty')}</li>`;
  list.setAttribute('aria-busy', 'false');
  const me = data.me;
  $('#board-me').innerHTML = `${me?.rank ? `<p class="board-me">${t('board.myRank', { rank: me.rank, total: me.total, value: formatValue(id, me.value) })}</p>` : `<p class="muted">${t('board.notYet')}</p>`}
    ${offline ? `<p class="meta">${icon('wifiOff')} ${t('board.cached', { time: new Date(savedAt).toLocaleString() })}</p>` : ''}`;
  $('#board-more').innerHTML = data.rows.length === 50 && !offline ? button(t('board.more'), 'board-more', { size: 'sm' }) : '';
}

async function load(page = 1) {
  const { id, start } = current();
  const key = cacheKey(id, start);
  if (page === 1) {
    const cached = await state.repo.db.meta.get(key);
    if (cached) paint(id, cached.value, { offline: navigator.onLine === false, savedAt: cached.value.savedAt });
  }
  if (navigator.onLine === false) { if (page === 1 && !(await state.repo.db.meta.get(key))) $('#board-list').innerHTML = `<li class="muted">${t('board.offline')}</li>`; return; }
  try {
    const data = await lb.board(id, start, page);
    if (current().id !== id || current().start !== start) return;
    if (page === 1) await state.repo.db.meta.put({ key, value: { ...data, savedAt: Date.now() } });
    paint(id, data, { page });
  } catch (error) {
    const list = $('#board-list');
    if (list && page === 1 && !(await state.repo.db.meta.get(key))) list.innerHTML = `<li class="form-error">${esc(error.message)}</li>`;
  }
}

export async function mount() {
  if (!cloudEnabled() || !linked()) return;
  if (!lb.optedIn()) {
    lb.publicProfile().then(p => { if (p && $('#lb-profile')) $('#lb-profile').innerHTML = joinForm({ ...p, leaderboard_opt_in: true }); if (lb.optedIn()) renderRoute({ focus: false }); }).catch(() => {});
    return;
  }
  lb.flushOutbox().catch(() => null);
  load();
}

export const submits = {
  'board-profile': async (form, data) => {
    const nickname = String(data.nickname || '').trim();
    if (!/^[A-Za-z0-9_.-]{3,24}$/.test(nickname)) throw new UserError(t('board.errors.nickname_shape'));
    const optIn = data.optIn === '1';
    await lb.savePublicProfile({ nickname, avatar: AVATARS.includes(data.avatar) ? data.avatar : 'dumbbell', optIn });
    toast(optIn ? t('board.joined') : t('board.saved'));
    renderRoute({ focus: false });
  },
};

export const actions = {
  'board-pick': el => {
    if (el.dataset.locked) { location.hash = 'plans'; return; }
    state.ui.board = { id: el.dataset.value, start: periodStart(el.dataset.value, todayUtc()), page: 1 };
    renderRoute({ focus: false });
  },
  'board-period': el => {
    const u = current();
    u.start = shiftPeriod(u.id, u.start, Number(el.dataset.step));
    u.page = 1;
    renderRoute({ focus: false });
  },
  'board-more': () => { const u = current(); u.page += 1; return load(u.page); },
  'board-edit': async () => { $('#lb-profile').innerHTML = joinForm(await lb.publicProfile()); $('#lb-nick')?.focus(); },
  'board-stop': () => confirmDialog({ title: t('board.stopTitle'), text: t('board.stopText'), confirmLabel: t('board.stop'), danger: false,
    onConfirm: async () => { await lb.stopSharing(); closeModal(); renderRoute({ focus: false }); toast(t('board.stopped')); } }),
  'board-remove': () => confirmDialog({ title: t('board.removeTitle'), text: t('board.removeText'), confirmLabel: t('board.remove'),
    onConfirm: async () => { await lb.removeMyEntries(); closeModal(); renderRoute({ focus: false }); toast(t('board.removed')); } }),
};
