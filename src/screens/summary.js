import { t, plural } from '../i18n/index.js';
import { esc, num, button, icon } from '../ui/html.js';
import { state } from '../app/state.js';
import { openModal } from '../app/dom.js';
import { sessionVolume } from '../domain/stats.js';
import { sessionKcal } from '../domain/calories.js';
import { latestWeight, recoveryNow, recoveryList } from './nutrition.js';
import { checkAchievements } from '../app/achievements.js';
import { badge } from '../ui/badge.js';
import { RULES } from '../domain/achievements/rules.js';

// Shown right after a session is saved: what you did, what it likely cost, and when each muscle is ready again.
export async function showSummary(id) {
  const s = state.sessions.find(x => x.id === id);
  if (!s) return;
  const { newUnlocks } = await checkAchievements();
  const earned = newUnlocks.length ? `<section class="earned" aria-labelledby="earned-h"><h3 id="earned-h" class="sub-h">${t('ach.unlockedMany', { count: newUnlocks.length })}</h3><ul class="unlock-list">${newUnlocks.slice(0, 4).map(u => `<li>${badge(RULES.find(r => r.id === u.ruleId)?.icon || 'trophy', u.tier, { size: 'sm' })}<div><strong>${t(`ach.${u.ruleId}.name`)}</strong><p class="meta">+${u.points} ${t('ach.points')}</p></div></li>`).join('')}</ul></section>` : '';
  const weight = latestWeight();
  const kcal = sessionKcal(s, weight);
  const volume = sessionVolume(s);
  const km = (s.cardio || []).reduce((sum, c) => sum + Number(c.distanceKm || 0), 0);
  const sets = (s.sets || []).length;
  const density = s.durationMinutes ? sets / s.durationMinutes * 10 : 0;
  const cardioMinutes = (s.cardio || []).reduce((sum, c) => sum + Number(c.durationMinutes || 0), 0);
  const pace = km && cardioMinutes ? km / (cardioMinutes / 60) : null;
  const tiles = [
    [t('summary.duration'), `${s.durationMinutes} ${t('common.min')}`],
    sets ? [t('summary.volume'), `${num(volume)} ${t('common.kg')}`] : null,
    km ? [t('summary.distance'), `${num(km, 2)} ${t('common.km')}`] : null,
    sets ? [t('summary.intensity'), t('summary.setsPer10', { n: num(density, 1) })] : pace ? [t('summary.intensity'), `${num(pace, 1)} km/h`] : null,
    [t('summary.kcal'), kcal ? `${num(kcal.low)}–${num(kcal.high)} kcal` : t('summary.kcalNeedWeight')],
  ].filter(Boolean);
  openModal({ title: t('summary.title'), subtitle: `${esc(s.name)}`, body: `
    ${earned}<ul class="summary-tiles">${tiles.map(([k, v]) => `<li><span>${k}</span><strong class="num">${v}</strong></li>`).join('')}</ul>
    ${kcal ? `<details class="why"><summary>${t('common.whyNumber')}</summary><p>${t(sets && !km ? 'summary.whyKcalStrength' : 'summary.whyKcalCardio', { met: `${kcal.mets[0]}–${kcal.mets[1]}`, weight: num(weight, 1), minutes: s.durationMinutes })}</p></details>` : ''}
    ${sets ? `<h3 class="sub-h">${t('summary.recoveryTitle')}</h3>${recoveryList(recoveryNow())}` : ''}
    <p class="footnote">${plural('summary.setsDone', sets)} ${t('summary.estimateNote')}</p>
    <div class="modal-actions"><a class="btn btn-ghost" href="#nutrition" data-action="close-modal">${icon('heart')}<span>${t('summary.toNutrition')}</span></a>${button(t('common.done'), 'close-modal', { icon: 'check', variant: 'primary' })}</div>` });
}

export function listen() {
  document.addEventListener('forgefit:session-saved', e => showSummary(e.detail.id));
}
