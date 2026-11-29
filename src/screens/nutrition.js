import { t } from '../i18n/index.js';
import { esc, icon, button, num, dateLabel } from '../ui/html.js';
import { state, caps } from '../app/state.js';
import { dailyTargets, ageFrom } from '../domain/calories.js';
import { recovery } from '../domain/recovery.js';
import { getExercise } from '../exercises/catalog.js';
import { todayLocal } from '../domain/stats.js';

export const latestWeight = () => state.weights.at(-1)?.weightKg ?? null;

export function todayTargets() {
  const today = todayLocal();
  return dailyTargets(state.profile, { weightKg: latestWeight(), sessionsToday: state.sessions.filter(s => s.date === today), today });
}
export const recoveryNow = () => recovery(state.sessions, new Date(), getExercise);

const range = (r, unit = '', digits = 0) => (r.low === r.high ? `${num(r.low, digits)}${unit}` : `${num(r.low, digits)}–${num(r.high, digits)}${unit}`);
const why = text => `<details class="why"><summary>${t('common.whyNumber')}</summary><p>${text}</p></details>`;
const timeLabel = iso => new Intl.DateTimeFormat(document.documentElement.lang || 'en', { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

export function recoveryList(rec, { limit = 6 } = {}) {
  const recovering = rec.byMuscle.filter(m => m.status === 'recovering');
  if (!rec.byMuscle.length) return `<p class="muted">${t('nutrition.recoveryEmpty')}</p>`;
  return `<ul class="recovery-list">${(recovering.length ? recovering : rec.byMuscle).slice(0, limit).map(m => `<li>
    <span class="muscle">${esc(t(`muscles.${m.muscle}`))}</span>
    <span class="${m.status === 'ready' ? 'ok' : 'wait'}">${m.status === 'ready' ? t('nutrition.ready') : t('nutrition.readyBetween', { from: timeLabel(m.readyFrom), to: timeLabel(m.readyBy) })}</span></li>`).join('')}</ul>
    ${rec.overall.suggestRestDay ? `<p class="banner banner-live">${icon('heart')} ${t('nutrition.restDay', { days: rec.overall.trainingDays7 })}</p>` : ''}`;
}

export function render() {
  const r = todayTargets();
  const full = caps().nutrition === 'full';
  const rec = recoveryNow();
  const notes = r.notes || [];
  const head = `<header class="page-head"><div><h1>${t('nutrition.title')}</h1><p class="lead">${t('nutrition.lead')}</p></div></header>`;
  const safety = `<p class="footnote disclaimer">${icon('info')} ${t('nutrition.safety')}</p>`;
  if (!r.kcal) {
    return `${head}<section class="panel"><h2>${t('nutrition.needTitle')}</h2><p class="panel-text">${t('nutrition.needText')}</p>
      <ul class="bullets">${r.missing.map(m => `<li>${t(`nutrition.missing.${m}`)}</li>`).join('')}</ul>
      <div class="actions">${button(t('nav.logWeight'), 'weight', { icon: 'plus', variant: 'primary' })}<a class="btn btn-secondary" href="#settings">${t('nutrition.editProfile')}</a></div></section>
      <section class="panel"><h2>${t('nutrition.recoveryTitle')}</h2>${recoveryList(rec)}</section>${safety}`;
  }
  const b = r.bmr;
  const age = ageFrom(state.profile.birthYear, todayLocal());
  const noteText = notes.filter(n => ['under18', 'lowBmi', 'floor', 'sexUnknown'].includes(n)).map(n => `<li>${t(`nutrition.note.${n}`)}</li>`).join('');
  return `${head}
    ${noteText ? `<section class="banner banner-info" role="note"><ul class="bullets">${noteText}</ul></section>` : ''}
    <div class="grid-2">
      <section class="panel" aria-labelledby="kcal-h"><div class="panel-head"><div><h2 id="kcal-h">${t('nutrition.kcalTitle')}</h2><p class="panel-sub">${t(`nutrition.goal.${r.goalApplied}`)}</p></div><span class="badge">${t('common.estimate')}</span></div>
        <p class="big-num num">${range(r.kcal)}<small>${t('nutrition.kcalUnit')}</small></p>
        <dl class="kv"><div><dt>${t('nutrition.bmr')}</dt><dd>${range({ low: b.range[0], high: b.range[1] })} kcal</dd></div>
          <div><dt>${t('nutrition.maintenance')}</dt><dd>${range(r.maintenance)} kcal</dd></div>
          <div><dt>${t('nutrition.training')}</dt><dd>${r.exercise.high ? `+${range(r.exercise)} kcal` : t('nutrition.noTraining')}</dd></div></dl>
        ${why(t(b.formula === 'katch-mcardle' ? 'nutrition.whyKcalKatch' : 'nutrition.whyKcal', { weight: num(latestWeight(), 1), age: age ?? '?' }))}
      </section>
      <section class="panel" aria-labelledby="macro-h"><div class="panel-head"><div><h2 id="macro-h">${t('nutrition.macrosTitle')}</h2><p class="panel-sub">${t('nutrition.macrosLead')}</p></div><span class="badge">${t('common.estimate')}</span></div>
        ${full ? `<ul class="macros">
          <li><span>${t('nutrition.protein')}</span><strong class="num">${range(r.proteinG, ' g')}</strong></li>
          <li><span>${t('nutrition.carbs')}</span><strong class="num">${range(r.carbsG, ' g')}</strong></li>
          <li><span>${t('nutrition.fat')}</span><strong class="num">${range(r.fatG, ' g')}</strong></li>
          <li><span>${t('nutrition.fluids')}</span><strong class="num">${range(r.fluidL, ' L', 1)}</strong></li></ul>
          ${why(t('nutrition.whyMacros'))}`
          : `<div class="locked-box"><p><strong>${t('nutrition.lockedTitle')}</strong></p><p>${t('nutrition.lockedText')}</p>${button(t('exercise.seePlans'), 'goto-plans', { icon: 'arrow', size: 'sm' })}</div>${why(t('nutrition.whyMacros'))}`}
      </section>
    </div>
    <section class="panel" aria-labelledby="rec-h"><div class="panel-head"><div><h2 id="rec-h">${t('nutrition.recoveryTitle')}</h2><p class="panel-sub">${t('nutrition.recoveryLead')}</p></div></div>
      ${recoveryList(rec, { limit: 12 })}${why(t('nutrition.whyRecovery'))}</section>
    <p class="meta">${t('nutrition.basedOn', { date: state.weights.at(-1) ? dateLabel(state.weights.at(-1).date) : '' })} ${t('nutrition.scienceLink')}</p>
    ${safety}`;
}
