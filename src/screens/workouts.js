import { t, plural } from '../i18n/index.js';
import { esc, attr, icon, button, iconButton, empty } from '../ui/html.js';
import { state } from '../app/state.js';
import { refresh, UserError } from '../app/app.js';
import { $, $$, openModal, closeModal, toast, confirmDialog } from '../app/dom.js';
import { allExercises, exerciseName, localized } from '../exercises/catalog.js';
import { LIMITS, clipText, inRange } from '../domain/limits.js';
import { startPlan, workoutModal } from './logger.js';

export const FOCUS = ['Push', 'Pull', 'Legs', 'Upper', 'Lower', 'Full body', 'Custom'];
export const focusLabel = focus => { const key = `workouts.focus.${focus}`; const label = t(key); return label === key ? focus : label; };
const setsOf = plan => plan.exercises.reduce((n, e) => n + e.sets, 0);

export function render() {
  const cards = state.plans.map(p => `<article class="panel plan-card">
      <div class="plan-top"><span class="badge">${esc(focusLabel(p.focus))}</span>${p.sample ? `<span class="badge badge-muted">${t('common.sample')}</span>` : ''}
        <div class="row-actions">${iconButton(t('workouts.editAria', { name: p.name }), 'edit-plan', 'edit', `data-id="${attr(p.id)}"`)}${iconButton(t('workouts.copyAria', { name: p.name }), 'copy-plan', 'copy', `data-id="${attr(p.id)}"`)}</div></div>
      <h2>${esc(p.name)}</h2>
      <p class="meta">${plural('workouts.exercises', p.exercises.length)}, ${plural('workouts.sets', setsOf(p))}</p>
      ${p.notes ? `<p class="notes">${esc(p.notes)}</p>` : ''}
      <ul class="plan-list">${p.exercises.map(e => `<li><span>${esc(exerciseName(e.exerciseId, e.legacyName))}</span><span class="num">${e.sets} × ${e.reps}</span></li>`).join('')}</ul>
      <div class="card-actions">${button(t('workouts.startWorkout'), 'start-plan', { icon: 'arrow', variant: 'secondary', attrs: `data-id="${attr(p.id)}"` })}${iconButton(t('workouts.deleteAria', { name: p.name }), 'delete-plan', 'trash', `data-id="${attr(p.id)}"`)}</div>
    </article>`).join('');
  return `<header class="page-head"><div><h1>${t('workouts.title')}</h1><p class="lead">${t('workouts.lead')}</p></div><div class="head-actions">${button(t('cardio.log'), 'log-cardio', { icon: 'run', variant: 'secondary' })}${button(t('workouts.new'), 'new-plan', { icon: 'plus', variant: 'primary' })}</div></header>
    ${state.plans.length ? `<div class="plans-grid">${cards}<button type="button" class="panel new-card" data-action="new-plan">${icon('plus')}<strong>${t('workouts.newCard')}</strong><span>${t('workouts.newCardText')}</span></button></div>`
      : `<section class="panel">${empty({ title: t('workouts.emptyTitle'), text: t('workouts.emptyText'), action: 'new-plan', label: t('workouts.new'), art: 'kettlebell' })}</section>`}`;
}

function exerciseOptions(selected) {
  const options = allExercises().map(e => ({ slug: e.slug, name: localized(e.name) })).sort((a, b) => a.name.localeCompare(b.name));
  const missing = selected && !options.some(o => o.slug === selected) ? `<option value="${attr(selected)}" selected>${esc(exerciseName(selected))}</option>` : '';
  return missing + options.map(o => `<option value="${attr(o.slug)}"${o.slug === selected ? ' selected' : ''}>${esc(o.name)}</option>`).join('');
}

const planRow = (e = { exerciseId: 'barbell-bench-press', sets: 3, reps: 10, restSeconds: 90 }) => `<div class="builder-row">
  <select name="exerciseId" aria-label="${t('planForm.movement')}">${exerciseOptions(e.exerciseId)}</select>
  <input type="number" name="sets" inputmode="numeric" aria-label="${t('planForm.sets')}" value="${e.sets}" min="1" max="${LIMITS.sets}" required>
  <input type="number" name="reps" inputmode="numeric" aria-label="${t('planForm.reps')}" value="${e.reps}" min="1" max="${LIMITS.reps[1]}" required>
  <input type="number" name="restSeconds" inputmode="numeric" aria-label="${t('planForm.rest')}" value="${e.restSeconds}" min="0" max="${LIMITS.restSeconds[1]}" step="5" required>
  ${iconButton(t('planForm.remove'), 'drop-exercise-row', 'close')}</div>`;

export function planForm(id = null, copy = false) {
  const original = state.plans.find(p => p.id === id);
  const p = original ? { ...original, name: copy ? t('planForm.copySuffix', { name: original.name.slice(0, 70) }) : original.name }
    : { name: '', focus: 'Full body', notes: '', exercises: [{ exerciseId: 'barbell-bench-press', sets: 3, reps: 10, restSeconds: 90 }] };
  const editing = original && !copy;
  openModal({ title: editing ? t('planForm.editTitle') : t('planForm.newTitle'), subtitle: t('planForm.lead'), wide: true, body: `<form data-form="plan" data-id="${editing ? attr(original.id) : ''}" novalidate>
    <div class="form-grid">
      <div class="field"><label for="plan-name">${t('planForm.name')}</label><input id="plan-name" name="name" maxlength="${LIMITS.name}" required value="${attr(p.name)}" placeholder="${attr(t('planForm.namePlaceholder'))}"></div>
      <div class="field"><label for="plan-focus">${t('planForm.focus')}</label><select id="plan-focus" name="focus">${FOCUS.map(f => `<option value="${f}"${f === p.focus ? ' selected' : ''}>${esc(focusLabel(f))}</option>`).join('')}</select></div>
    </div>
    <fieldset class="builder"><legend>${t('planForm.exercises')}</legend>
      <div class="builder-head" aria-hidden="true"><span>${t('planForm.movement')}</span><span>${t('planForm.sets')}</span><span>${t('planForm.reps')}</span><span>${t('planForm.rest')}</span><span></span></div>
      <div class="builder-rows">${p.exercises.map(planRow).join('')}</div>
      ${button(t('planForm.add'), 'add-exercise', { icon: 'plus', variant: 'ghost', size: 'sm' })}
    </fieldset>
    <div class="field"><label for="plan-notes">${t('planForm.notes')} <span class="opt">(${t('common.optional')})</span></label><textarea id="plan-notes" name="notes" maxlength="${LIMITS.notes}" placeholder="${attr(t('planForm.notesPlaceholder'))}">${esc(p.notes)}</textarea></div>
    <p class="form-error" role="alert"></p>
    <div class="modal-actions">${button(t('common.cancel'), 'close-modal', { variant: 'ghost' })}<button class="btn btn-primary" type="submit">${icon('check')}<span>${t('planForm.save')}</span></button></div>
  </form>` });
}

export function chooseWorkout() {
  if (state.draft) return workoutModal();
  if (!state.plans.length) return planForm();
  openModal({ title: t('choose.title'), subtitle: t('choose.lead'), body: `<ul class="choice-list">${state.plans.map(p => `<li>
    <div><span class="badge">${esc(focusLabel(p.focus))}</span><h3>${esc(p.name)}</h3><p class="meta">${plural('workouts.exercises', p.exercises.length)}, ${plural('workouts.sets', setsOf(p))}</p></div>
    ${button(t('common.start'), 'start-plan', { icon: 'arrow', variant: 'primary', size: 'sm', attrs: `data-id="${attr(p.id)}"` })}</li>`).join('')}</ul>` });
}

export const actions = {
  'new-plan': () => planForm(),
  'edit-plan': el => planForm(el.dataset.id),
  'copy-plan': el => planForm(el.dataset.id, true),
  'choose-workout': () => chooseWorkout(),
  'start-plan': el => startPlan(el.dataset.id),
  'add-exercise': () => {
    const rows = $('.builder-rows');
    if (rows.children.length >= LIMITS.planExercises) return toast(t('planForm.maxExercises'));
    rows.insertAdjacentHTML('beforeend', planRow());
    $('select', rows.lastElementChild).focus();
  },
  'drop-exercise-row': el => {
    if ($$('.builder-row').length > 1) el.closest('.builder-row').remove();
    else toast(t('planForm.minOne'));
  },
  'delete-plan': el => {
    const plan = state.plans.find(p => p.id === el.dataset.id);
    if (!plan) return;
    confirmDialog({ title: t('planForm.deleteTitle', { name: esc(plan.name) }), text: t('planForm.deleteText'), confirmLabel: t('common.delete'),
      onConfirm: async () => { await state.repo.plans.remove(plan.id); closeModal(); await refresh(); toast(t('planForm.deleted')); } });
  },
};

export const submits = {
  async plan(form, data) {
    const exercises = $$('.builder-row', form).map(row => ({
      exerciseId: $('[name=exerciseId]', row).value,
      sets: Number($('[name=sets]', row).value), reps: Number($('[name=reps]', row).value), restSeconds: Number($('[name=restSeconds]', row).value),
    }));
    const name = clipText(data.name, LIMITS.name);
    if (!name) throw new UserError(`${t('planForm.name')}: ${t('errors.required')}`);
    if (exercises.some(e => !inRange(e.sets, [1, LIMITS.sets]))) throw new UserError(`${t('planForm.sets')}: ${t('errors.range', { min: 1, max: LIMITS.sets })}`);
    if (exercises.some(e => !inRange(e.reps, LIMITS.reps))) throw new UserError(`${t('planForm.reps')}: ${t('errors.range', { min: 1, max: LIMITS.reps[1] })}`);
    if (exercises.some(e => !inRange(e.restSeconds, LIMITS.restSeconds))) throw new UserError(`${t('planForm.rest')}: ${t('errors.range', { min: 0, max: LIMITS.restSeconds[1] })}`);
    const id = form.dataset.id;
    const existing = id ? state.plans.find(p => p.id === id) : null;
    await state.repo.plans.save({ ...(existing || {}), name, focus: FOCUS.includes(data.focus) ? data.focus : 'Custom', notes: clipText(data.notes, LIMITS.notes), exercises });
    closeModal();
    await refresh();
    toast(t('planForm.saved'));
  },
};
