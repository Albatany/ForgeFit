import { t, plural } from '../i18n/index.js';
import { esc, attr, icon, num, dateLabel, empty, button, iconButton, stat } from '../ui/html.js';
import { lineChart } from '../ui/charts.js';
import { state } from '../app/state.js';
import { refresh, UserError } from '../app/app.js';
import { openModal, closeModal, toast, confirmDialog } from '../app/dom.js';
import { exerciseName } from '../exercises/catalog.js';
import { personalRecords, todayLocal } from '../domain/stats.js';
import { countUp } from '../ui/motion.js';
import { LIMITS, inRange, isDay } from '../domain/limits.js';
import { formatInput, parseDecimal } from '../ui/number.js';

export function render() {
  const { weights, sessions, profile } = state;
  const first = weights[0], last = weights.at(-1);
  const change = last && first ? Number(last.weightKg) - Number(first.weightKg) : 0;
  const prs = personalRecords(sessions);
  const totalSets = sessions.reduce((n, s) => n + (s.sets || []).length, 0);
  return `<header class="page-head"><div><h1>${t('progress.title')}</h1><p class="lead">${t('progress.lead')}</p></div>${button(t('nav.logWeight'), 'weight', { icon: 'plus', variant: 'primary' })}</header>
    <div class="stats">
      ${stat({ label: t('progress.latest'), value: last?.weightKg, digits: 2, unit: t('common.kg'), foot: last ? dateLabel(last.date) : t('progress.latestNone'), ic: 'weight', display: last ? undefined : t('common.dash') })}
      ${stat({ label: t('progress.change'), value: change, digits: 2, unit: t('common.kg'), foot: t('progress.changeFoot'), ic: 'chart', display: weights.length > 1 ? `${change > 0 ? '+' : ''}${num(change, 2)}` : t('common.dash') })}
      ${stat({ label: t('progress.target'), value: profile.targetWeightKg, digits: 2, unit: t('common.kg'), foot: t('progress.targetFoot'), ic: 'target', display: profile.targetWeightKg ? undefined : t('common.dash') })}
      ${stat({ label: t('progress.total'), value: sessions.length, foot: t('progress.totalFoot', { count: num(totalSets) }), ic: 'trophy' })}
    </div>
    <div class="grid-2 wide-left">
      <div class="stack">
        <section class="panel" aria-labelledby="wchart-h"><div class="panel-head"><div><h2 id="wchart-h">${t('progress.chartTitle')}</h2><p class="panel-sub">${t('progress.chartLead')}</p></div><span class="badge badge-muted">${t('common.kg')}</span></div>
          ${weights.length ? lineChart(weights.map(w => ({ date: w.date, value: Number(w.weightKg) })), { aria: t('progress.chartAria', { list: weights.map(w => `${w.date} ${num(w.weightKg, 2)}`).join(', ') }), label: p => `${dateLabel(p.date)}: ${num(p.value, 2)} kg` })
            : empty({ title: t('progress.weightEmptyTitle'), text: t('progress.weightEmptyText'), action: 'weight', label: t('progress.weightEmptyButton'), art: 'weight' })}</section>
        <section class="panel" aria-labelledby="whist-h"><div class="panel-head"><h2 id="whist-h">${t('progress.history')}</h2><span class="badge badge-muted">${plural('progress.entries', weights.length)}</span></div>
          ${weights.length ? `<ul class="weight-list">${[...weights].reverse().map(w => `<li><span><strong>${dateLabel(w.date)}</strong><small>${t('progress.bodyWeight')}</small></span>
            <span class="num weight-val">${num(w.weightKg, 2)} ${t('common.kg')}</span>
            ${iconButton(t('progress.editWeight', { date: dateLabel(w.date) }), 'edit-weight', 'edit', `data-id="${attr(w.id)}"`)}${iconButton(t('progress.deleteWeight', { date: dateLabel(w.date) }), 'delete-weight', 'trash', `data-id="${attr(w.id)}"`)}</li>`).join('')}</ul>` : `<p class="muted">${t('progress.weightEmptyText')}</p>`}</section>
      </div>
      <section class="panel" aria-labelledby="pr-h"><div class="panel-head"><div><h2 id="pr-h">${t('progress.prTitle')}</h2><p class="panel-sub">${t('progress.prLead')}</p></div>${icon('trophy')}</div>
        ${prs.length ? `<ul class="pr-list">${prs.map(p => `<li><span class="session-mark">${icon('dumbbell')}</span><span class="session-main"><strong>${esc(exerciseName(p.exerciseId))}</strong><small>${t('progress.prReps', { reps: p.reps, date: dateLabel(p.date) })}</small></span><span class="pr-weight num">${num(p.weightKg, 2)}<small>${t('common.kg')}</small></span></li>`).join('')}</ul>`
          : empty({ title: t('progress.prEmptyTitle'), text: t('progress.prEmptyText'), art: 'plate' })}
        <p class="footnote">${t('progress.prNote')}</p></section>
    </div>`;
}

export function mount() { document.querySelectorAll('#content [data-count]').forEach(el => countUp(el)); }

export function weightForm(id = null) {
  const w = state.weights.find(x => x.id === id);
  openModal({ title: w ? t('weightForm.editTitle') : t('weightForm.newTitle'), subtitle: t('weightForm.lead'), body: `<form data-form="weight" novalidate><div class="form-grid">
    <div class="field"><label for="weight-date">${t('weightForm.date')}</label><input id="weight-date" name="date" type="date" max="${todayLocal()}" value="${attr(w?.date || todayLocal())}" ${w ? 'readonly' : ''} required></div>
    <div class="field"><label for="weight-kg">${t('weightForm.weight')}</label><input id="weight-kg" name="weightKg" type="text" inputmode="decimal" autocomplete="off" placeholder="${attr(t('weightForm.placeholder'))}" value="${attr(formatInput(w?.weightKg ?? ''))}" required autofocus></div></div>
    <p class="form-error" role="alert"></p>
    <div class="modal-actions">${button(t('common.cancel'), 'close-modal', { variant: 'ghost' })}<button type="submit" class="btn btn-primary">${icon('check')}<span>${t('weightForm.save')}</span></button></div></form>` });
}

export const actions = {
  weight: () => weightForm(),
  'edit-weight': el => weightForm(el.dataset.id),
  'delete-weight': el => confirmDialog({ title: t('weightForm.deleteTitle'), text: t('weightForm.deleteText'), confirmLabel: t('common.delete'),
    onConfirm: async () => { await state.repo.weights.remove(el.dataset.id); closeModal(); await refresh(); toast(t('weightForm.deleted')); } }),
};

export const submits = {
  async weight(_form, data) {
    if (!isDay(data.date) || data.date > todayLocal()) throw new UserError(`${t('weightForm.date')}: ${t('errors.future')}`);
    const kg = parseDecimal(data.weightKg);
    if (!inRange(kg, LIMITS.bodyWeightKg)) throw new UserError(`${t('weightForm.weight')}: ${t('errors.range', { min: LIMITS.bodyWeightKg[0], max: LIMITS.bodyWeightKg[1] })}`);
    await state.repo.weights.upsert({ date: data.date, weightKg: kg });
    closeModal();
    await refresh();
    toast(t('weightForm.saved'));
    document.dispatchEvent(new CustomEvent('forgefit:weight-saved'));
  },
};
