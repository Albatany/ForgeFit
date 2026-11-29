import { t } from '../i18n/index.js';
import { esc, attr, icon, button, num } from '../ui/html.js';
import { state } from '../app/state.js';
import { refresh, renderRoute, UserError } from '../app/app.js';
import { openModal, closeModal, toast, confirmDialog } from '../app/dom.js';
import { exerciseName } from '../exercises/catalog.js';
import { LIMITS, clipText, inRange, isDay } from '../domain/limits.js';
import { todayLocal } from '../domain/stats.js';
import { formatInput, parseDecimal } from '../ui/number.js';

let saveTimer = null;
const persistDraft = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => (state.draft ? state.repo.draft.set(state.draft) : state.repo.draft.clear()), 250);
};

function lastWeight(exerciseId) {
  for (const s of state.sessions) {
    const set = (s.sets || []).find(x => x.exerciseId === exerciseId);
    if (set) return Number(set.weightKg);
  }
  return 0;
}

export function startPlan(id) {
  if (state.draft) { toast(t('logger.busy')); return workoutModal(); }
  const plan = state.plans.find(p => p.id === id);
  if (!plan) return;
  state.draft = {
    version: 2, planId: plan.id, name: plan.name, date: todayLocal(), notes: '', startedAt: Date.now(), durationMinutes: '',
    groups: plan.exercises.map(e => ({ exerciseId: e.exerciseId, legacyName: e.legacyName, restSeconds: e.restSeconds,
      sets: Array.from({ length: e.sets }, () => ({ reps: e.reps, weightKg: lastWeight(e.exerciseId), done: false })) })),
  };
  state.restUntil = 0;
  state.repo.draft.set(state.draft);
  renderRoute({ focus: false });
  workoutModal();
}

export function workoutModal() {
  const d = state.draft;
  if (!d) return;
  const groups = d.groups.map((g, gi) => {
    const name = exerciseName(g.exerciseId, g.legacyName);
    return `<section class="log-group" aria-labelledby="g${gi}"><h3 id="g${gi}">${esc(name)}</h3><p class="meta">${t('logger.restNote', { seconds: g.restSeconds })}</p>
      <div class="set-head" aria-hidden="true"><span>${t('logger.set')}</span><span>${t('logger.weight')}</span><span>${t('logger.reps')}</span><span>${t('logger.done')}</span></div>
      ${g.sets.map((s, si) => `<div class="set-row${s.done ? ' completed' : ''}"><span class="set-n num">${si + 1}</span>
        <input type="text" inputmode="decimal" autocomplete="off" value="${attr(formatInput(s.weightKg))}" data-input="draft-set" data-g="${gi}" data-s="${si}" data-field="weightKg" aria-label="${attr(t('logger.weightAria', { name, n: si + 1 }))}">
        <input type="number" inputmode="numeric" min="1" max="${LIMITS.reps[1]}" step="1" value="${attr(s.reps)}" data-input="draft-set" data-g="${gi}" data-s="${si}" data-field="reps" aria-label="${attr(t('logger.repsAria', { name, n: si + 1 }))}">
        <label class="check"><input type="checkbox" ${s.done ? 'checked' : ''} data-change="draft-set" data-g="${gi}" data-s="${si}" data-field="done"><span class="sr-only">${esc(t('logger.doneAria', { name, n: si + 1 }))}</span>${icon('check')}</label></div>`).join('')}
    </section>`;
  }).join('');
  openModal({ title: esc(d.name), subtitle: t('logger.lead'), wide: true, body: `<form data-form="workout" novalidate>
    <div class="timer-bar"><div><p class="label">${t('logger.time')}</p><p class="elapsed num" id="elapsed">00:00</p></div>
      <div class="rest"><output id="rest-count" class="num" aria-label="${attr(t('logger.restAria'))}" aria-live="off">${t('logger.restReady')}</output>${button(t('logger.rest'), 'rest-90', { icon: 'clock', variant: 'secondary', size: 'sm' })}</div></div>
    <div class="form-grid">
      <div class="field"><label for="session-name">${t('logger.sessionName')}</label><input id="session-name" name="name" maxlength="${LIMITS.name}" value="${attr(d.name)}" data-input="draft-field" data-field="name" required></div>
      <div class="field"><label for="session-date">${t('logger.sessionDate')}</label><input id="session-date" name="date" type="date" max="${todayLocal()}" value="${attr(d.date)}" data-input="draft-field" data-field="date" required></div>
    </div>
    ${groups}
    <div class="form-grid">
      <div class="field"><label for="session-duration">${t('logger.duration')} <span class="opt">(${t('common.optional')})</span></label><input id="session-duration" name="durationMinutes" type="number" inputmode="numeric" min="1" max="${LIMITS.durationMinutes[1]}" value="${attr(d.durationMinutes)}" data-input="draft-field" data-field="durationMinutes" aria-describedby="session-duration-help"><p class="help" id="session-duration-help">${t('logger.durationHelp')}</p></div>
      <div class="field"><label for="session-notes">${t('logger.notes')} <span class="opt">(${t('common.optional')})</span></label><textarea id="session-notes" name="notes" maxlength="${LIMITS.notes}" data-input="draft-field" data-field="notes">${esc(d.notes)}</textarea></div>
    </div>
    <p class="form-error" role="alert"></p>
    <div class="modal-actions">${button(t('logger.discard'), 'discard-workout', { icon: 'trash', variant: 'ghost' })}<button class="btn btn-primary" type="submit">${icon('check')}<span>${t('logger.save')}</span></button></div>
  </form>` });
  tick();
}

export function tick() {
  if (!state.draft) return;
  const elapsed = Math.max(0, Math.floor((Date.now() - state.draft.startedAt) / 1000));
  const el = document.getElementById('elapsed');
  if (el) el.textContent = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const rest = document.getElementById('rest-count');
  if (rest) {
    const left = Math.max(0, Math.ceil((state.restUntil - Date.now()) / 1000));
    rest.textContent = left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : t('logger.restReady');
    rest.classList.toggle('running', left > 0);
  }
}
setInterval(tick, 1000);

export const actions = {
  'resume-workout': () => workoutModal(),
  'rest-90': () => { state.restUntil = Date.now() + 90000; tick(); },
  'discard-workout': () => confirmDialog({ title: t('logger.discardTitle'), text: t('logger.discardText'), confirmLabel: t('logger.discard'),
    onConfirm: async () => { state.draft = null; state.restUntil = 0; await state.repo.draft.clear(); closeModal(); renderRoute({ focus: false }); toast(t('logger.discarded')); } }),
};

export const inputs = {
  'draft-field': el => { if (state.draft) { state.draft[el.dataset.field] = el.value; persistDraft(); } },
  'draft-set': el => {
    if (!state.draft) return;
    const g = state.draft.groups[Number(el.dataset.g)], s = g.sets[Number(el.dataset.s)];
    if (el.dataset.field === 'done') {
      s.done = el.checked;
      el.closest('.set-row').classList.toggle('completed', el.checked);
      if (el.checked) { state.restUntil = Date.now() + g.restSeconds * 1000; tick(); }
    } else s[el.dataset.field] = el.value;
    persistDraft();
  },
};

export const submits = {
  async workout(form, data) {
    const d = state.draft;
    const sets = d.groups.flatMap(g => g.sets.filter(s => s.done).map(s => ({ exerciseId: g.exerciseId, ...(g.legacyName ? { legacyName: g.legacyName } : {}), reps: Number(s.reps), weightKg: parseDecimal(s.weightKg) })));
    if (!sets.length) throw new UserError(t('logger.noSets'));
    if (sets.some(s => !inRange(s.reps, LIMITS.reps))) throw new UserError(`${t('logger.reps')}: ${t('errors.range', { min: 1, max: LIMITS.reps[1] })}`);
    if (sets.some(s => Number.isNaN(s.weightKg))) throw new UserError(t('logger.weightInvalid'));
    if (sets.some(s => !inRange(s.weightKg, LIMITS.weightKg))) throw new UserError(`${t('logger.weight')}: ${t('errors.range', { min: 0, max: LIMITS.weightKg[1] })}`);
    if (!isDay(data.date) || data.date > todayLocal()) throw new UserError(`${t('logger.sessionDate')}: ${t('errors.future')}`);
    const minutes = data.durationMinutes ? Number(data.durationMinutes) : Math.max(1, Math.ceil((Date.now() - d.startedAt) / 60000));
    if (!data.durationMinutes && minutes > LIMITS.durationMinutes[1]) throw new UserError(t('logger.tooLong'));
    if (!inRange(minutes, LIMITS.durationMinutes)) throw new UserError(`${t('logger.duration')}: ${t('errors.range', { min: 1, max: LIMITS.durationMinutes[1] })}`);
    const session = await state.repo.sessions.save({ name: clipText(data.name, LIMITS.name) || d.name, date: data.date, durationMinutes: minutes, notes: clipText(data.notes, LIMITS.notes), sets, cardio: [], kind: 'strength', planId: d.planId, startedAt: new Date(d.startedAt).toISOString() });
    state.draft = null; state.restUntil = 0;
    clearTimeout(saveTimer);
    await state.repo.draft.clear();
    closeModal();
    await refresh();
    toast(t('logger.saved'));
    document.dispatchEvent(new CustomEvent('forgefit:session-saved', { detail: { id: session.id } }));
  },
};
export { num };
