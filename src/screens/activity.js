import { t, plural } from '../i18n/index.js';
import { esc, attr, icon, num, dateLabel, empty, button } from '../ui/html.js';
import { state } from '../app/state.js';
import { refresh } from '../app/app.js';
import { $, openModal, closeModal, toast, confirmDialog } from '../app/dom.js';
import { exerciseName } from '../exercises/catalog.js';
import { sessionVolume, addDays, todayLocal } from '../domain/stats.js';

export function sessionRows(sessions) {
  return `<ul class="session-list">${sessions.map(s => {
    const exercises = new Set((s.sets || []).map(x => x.exerciseId)).size;
    const label = t('activity.details', { name: s.name, date: dateLabel(s.date) });
    return `<li><button type="button" class="session-row" data-action="session-detail" data-id="${attr(s.id)}" aria-label="${attr(label)}">
      <span class="session-mark">${icon(s.kind === 'cardio' ? 'run' : 'dumbbell')}</span>
      <span class="session-main"><strong>${esc(s.name)}</strong><small>${t('activity.meta', { sets: plural('workouts.sets', (s.sets || []).length), exercises: plural('workouts.exercises', exercises) })}</small></span>
      <span class="session-date">${dateLabel(s.date)}</span>
      <span class="session-num num">${s.durationMinutes} ${t('common.min')}</span>
      <span class="session-num num">${num(sessionVolume(s))} ${t('common.kg')}</span>
      ${icon('chevron', 'icon chev')}</button></li>`;
  }).join('')}</ul>`;
}

function filtered() {
  const range = state.ui.historyRange;
  const cutoff = range === 'all' ? '0000-00-00' : addDays(todayLocal(), 1 - Number(range));
  const q = state.ui.historySearch.trim().toLowerCase();
  return state.sessions.filter(s => s.date >= cutoff && s.name.toLowerCase().includes(q));
}

function results() {
  const sessions = filtered();
  const body = sessions.length ? sessionRows(sessions)
    : state.sessions.length ? empty({ title: t('activity.noMatchTitle'), text: t('activity.noMatchText'), art: 'search' })
      : empty({ title: t('activity.emptyTitle'), text: t('activity.emptyText'), action: 'choose-workout', label: t('overview.startWorkout'), art: 'barbell' });
  return `<div class="panel-head"><h2>${t('activity.journal')}</h2><span class="badge badge-muted">${plural('activity.count', sessions.length)}</span></div>${body}`;
}

export function render() {
  return `<header class="page-head"><div><h1>${t('activity.title')}</h1><p class="lead">${t('activity.lead')}</p></div><div class="head-actions">${button(t('cardio.log'), 'log-cardio', { icon: 'run', variant: 'secondary' })}${button(t('overview.startWorkout'), 'choose-workout', { icon: 'plus', variant: 'primary' })}</div></header>
    <div class="toolbar"><div class="search">${icon('search')}<input type="search" data-input="history-search" aria-label="${attr(t('activity.searchAria'))}" placeholder="${attr(t('activity.search'))}" value="${attr(state.ui.historySearch)}"></div>
      <select data-change="history-range" aria-label="${attr(t('activity.rangeAria'))}">${['all', '7', '30', '90'].map(v => `<option value="${v}"${state.ui.historyRange === v ? ' selected' : ''}>${t(`activity.ranges.${v}`)}</option>`).join('')}</select></div>
    <section class="panel" id="history-results" aria-live="polite">${results()}</section>`;
}

function sessionDetail(id) {
  const s = state.sessions.find(x => x.id === id);
  if (!s) return;
  const groups = new Map();
  (s.sets || []).forEach(set => { if (!groups.has(set.exerciseId)) groups.set(set.exerciseId, []); groups.get(set.exerciseId).push(set); });
  openModal({ title: esc(s.name), subtitle: `${dateLabel(s.date)}, ${s.durationMinutes} ${t('common.min')}, ${t('session.volume', { volume: num(sessionVolume(s)) })}`, body: `
    <span class="badge">${plural('session.completed', (s.sets || []).length)}</span>
    <div class="detail-sets">${[...groups.values()].map(sets => `<h3>${esc(exerciseName(sets[0].exerciseId, sets[0].legacyName))}</h3><ol>${sets.map((set, i) =>
      `<li><span>${t('session.set', { n: i + 1 })}</span><span class="num">${t('session.load', { weight: num(set.weightKg, 2), reps: set.reps })}</span></li>`).join('')}</ol>`).join('')}</div>
    ${s.notes ? `<p class="modal-text pre">${esc(s.notes)}</p>` : ''}
    <div class="modal-actions">${button(t('session.delete'), 'delete-session', { icon: 'trash', variant: 'danger', attrs: `data-id="${attr(s.id)}"` })}${button(t('common.done'), 'close-modal', { icon: 'check', variant: 'primary' })}</div>` });
}

export const actions = {
  'session-detail': el => sessionDetail(el.dataset.id),
  'delete-session': el => confirmDialog({ title: t('session.deleteTitle'), text: t('session.deleteText'), confirmLabel: t('common.delete'),
    onConfirm: async () => { await state.repo.sessions.remove(el.dataset.id); closeModal(); await refresh(); toast(t('session.deleted')); document.dispatchEvent(new CustomEvent('forgefit:session-deleted', { detail: { id: el.dataset.id } })); } }),
};

export const inputs = {
  'history-search': el => { state.ui.historySearch = el.value; $('#history-results').innerHTML = results(); },
  'history-range': el => { state.ui.historyRange = el.value; $('#history-results').innerHTML = results(); },
};
