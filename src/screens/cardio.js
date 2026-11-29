import { t } from '../i18n/index.js';
import { attr, icon, button } from '../ui/html.js';
import { state } from '../app/state.js';
import { refresh, UserError } from '../app/app.js';
import { openModal, closeModal, toast } from '../app/dom.js';
import { CARDIO } from '../domain/calories.js';
import { LIMITS, clipText, inRange, isDay } from '../domain/limits.js';
import { todayLocal } from '../domain/stats.js';
import { parseDecimal } from '../ui/number.js';

export const ACTIVITIES = Object.keys(CARDIO);

export function cardioForm() {
  const opt = a => `<option value="${a}">${t(`cardio.activity.${a}`)}</option>`;
  openModal({ title: t('cardio.title'), subtitle: t('cardio.lead'), body: `<form data-form="cardio" novalidate><div class="form-grid">
    <div class="field"><label for="c-act">${t('cardio.activityLabel')}</label><select id="c-act" name="activity" data-change="cardio-activity">${ACTIVITIES.map(opt).join('')}</select></div>
    <div class="field"><label for="c-date">${t('logger.sessionDate')}</label><input id="c-date" name="date" type="date" max="${todayLocal()}" value="${todayLocal()}" required></div>
    <div class="field"><label for="c-min">${t('cardio.duration')}</label><input id="c-min" name="durationMinutes" type="number" inputmode="numeric" min="1" max="${LIMITS.durationMinutes[1]}" required autofocus></div>
    <div class="field" data-distance><label for="c-km">${t('cardio.distance')} <span class="opt">(${t('common.optional')})</span></label><input id="c-km" name="distanceKm" type="text" inputmode="decimal" autocomplete="off" aria-describedby="c-km-help"><p class="help" id="c-km-help">${t('cardio.distanceHelp')}</p></div>
    <div class="field" data-effort hidden><label for="c-eff">${t('cardio.effort')}</label><select id="c-eff" name="effort">${['light', 'moderate', 'vigorous'].map(e => `<option value="${e}"${e === 'moderate' ? ' selected' : ''}>${t(`cardio.efforts.${e}`)}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label for="c-notes">${t('logger.notes')} <span class="opt">(${t('common.optional')})</span></label><textarea id="c-notes" name="notes" maxlength="${LIMITS.notes}"></textarea></div>
    <p class="form-error" role="alert"></p>
    <div class="modal-actions">${button(t('common.cancel'), 'close-modal', { variant: 'ghost' })}<button class="btn btn-primary" type="submit">${icon('check')}<span>${t('cardio.save')}</span></button></div></form>` });
}

export const actions = { 'log-cardio': () => cardioForm() };

export const inputs = {
  'cardio-activity': el => {
    const a = CARDIO[el.value];
    const form = el.form;
    form.querySelector('[data-distance]').hidden = !a.distance;
    form.querySelector('[data-effort]').hidden = !a.efforts;
  },
};

export const submits = {
  async cardio(_form, data) {
    if (!CARDIO[data.activity]) throw new UserError(t('errors.generic'));
    const minutes = Number(data.durationMinutes);
    if (!inRange(minutes, LIMITS.durationMinutes)) throw new UserError(`${t('cardio.duration')}: ${t('errors.range', { min: 1, max: LIMITS.durationMinutes[1] })}`);
    if (!isDay(data.date) || data.date > todayLocal()) throw new UserError(`${t('logger.sessionDate')}: ${t('errors.future')}`);
    const km = data.distanceKm ? parseDecimal(data.distanceKm) : null;
    if (km !== null && (Number.isNaN(km) || !inRange(km, LIMITS.distanceKm))) throw new UserError(`${t('cardio.distance')}: ${t('errors.range', { min: 0, max: LIMITS.distanceKm[1] })}`);
    const entry = { activity: data.activity, durationMinutes: minutes, distanceKm: km, ...(CARDIO[data.activity].efforts ? { effort: data.effort } : {}) };
    const session = await state.repo.sessions.save({ name: t(`cardio.activity.${data.activity}`), date: data.date, durationMinutes: minutes, notes: clipText(data.notes, LIMITS.notes), sets: [], cardio: [entry], kind: 'cardio' });
    closeModal();
    await refresh();
    toast(t('logger.saved'));
    document.dispatchEvent(new CustomEvent('forgefit:session-saved', { detail: { id: session.id } }));
  },
};
export { attr };
