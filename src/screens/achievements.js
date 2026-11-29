import { t } from '../i18n/index.js';
import { esc, num, button, mascot, dateLabel } from '../ui/html.js';
import { badge } from '../ui/badge.js';
import { state } from '../app/state.js';
import { openModal } from '../app/dom.js';
import { currentAchievements } from '../app/achievements.js';
import { motionAllowed } from '../app/device.js';
import { RULES } from '../domain/achievements/rules.js';

const fmt = (rule, v) => (rule.fraction ? `${num(v * 100)}%` : rule.metric === 'totalVolume' ? `${num(v)} kg` : rule.metric === 'totalCardioKm' ? `${num(v, 1)} km` : num(v));
const unlockedAt = id => state.achievements.find(a => a.id === id)?.unlockedAt;

function card(item) {
  const { rule, value, tier, next, pct, locked } = item;
  const done = tier >= rule.tiers.length;
  const last = tier ? unlockedAt(`${rule.id}:${tier - 1}`) : null;
  return `<li class="panel ach${tier ? '' : ' ach-locked'}">
    ${badge(rule.icon, Math.max(0, tier - 1), { locked: !tier })}
    <div class="ach-body"><h3>${t(`ach.${rule.id}.name`)}</h3>
      <p class="meta">${t(`ach.${rule.id}.desc`)}</p>
      ${rule.tiers.length > 1 ? `<p class="tiers" aria-label="${t('ach.tierAria', { tier, total: rule.tiers.length })}">${rule.tiers.map((_, i) => `<span class="${i < tier ? 'on' : ''}"></span>`).join('')}</p>` : ''}
      ${done ? `<p class="ach-done">${t('ach.complete')}${last ? `, ${dateLabel(last.slice(0, 10))}` : ''}</p>`
        : `<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct * 100)}" aria-label="${esc(t(`ach.${rule.id}.name`))}"><span style="--p:${pct.toFixed(3)}"></span></div>
          <p class="meta">${t('ach.progress', { value: fmt(rule, value), next: fmt(rule, next) })}</p>`}
      ${locked ? `<p class="lock-note">${t('ach.plusOnly')}</p>` : ''}</div></li>`;
}

export function render() {
  const r = currentAchievements();
  const global = r.items.filter(i => i.rule.kind === 'global'), personal = r.items.filter(i => i.rule.kind === 'personal');
  const count = state.achievements.length;
  return `<header class="page-head"><div><h1>${t('ach.title')}</h1><p class="lead">${t('ach.lead')}</p></div></header>
    <section class="panel ach-summary">${mascot('sm', '')}<div><p class="big-num num">${num(r.score)}<small>${t('ach.points')}</small></p><p class="meta">${t('ach.count', { count })}</p></div></section>
    <h2 class="section-h">${t('ach.global')}</h2><ul class="ach-grid">${global.map(card).join('')}</ul>
    <h2 class="section-h">${t('ach.personal')}</h2><p class="meta">${t('ach.personalLead', { goal: t(`profile.goals.${state.profile.goal || 'general'}`) })}</p>
    <ul class="ach-grid">${personal.map(card).join('')}</ul>
    <p class="footnote">${t('ach.safetyNote')}</p>`;
}

// The unlock moment: one dialog for everything earned at once, the newest tier first.
export function showUnlocks(unlocks) {
  if (!unlocks.length) return;
  const items = unlocks.slice(0, 3), more = unlocks.length - items.length;
  openModal({ title: unlocks.length === 1 ? t('ach.unlockedOne') : t('ach.unlockedMany', { count: unlocks.length }), body: `
    <div class="unlock${motionAllowed() ? ' animate' : ''}">${mascot('sm', '')}
      <ul class="unlock-list">${items.map(u => `<li>${badge(ruleIcon(u.ruleId), u.tier, { size: 'lg' })}<div><strong>${t(`ach.${u.ruleId}.name`)}</strong><p class="meta">${t('ach.tierN', { n: u.tier + 1 })}, +${u.points} ${t('ach.points')}</p></div></li>`).join('')}</ul>
      ${more > 0 ? `<p class="meta">${t('ach.andMore', { count: more })}</p>` : ''}
      <p class="modal-text">${t('ach.unlockText')}</p></div>
    <div class="modal-actions"><a class="btn btn-ghost" href="#achievements" data-action="close-modal">${t('ach.seeAll')}</a>${button(t('common.done'), 'close-modal', { variant: 'primary' })}</div>` });
}
const ruleIcon = id => RULES.find(r => r.id === id)?.icon || 'trophy';
