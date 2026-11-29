import { t } from '../i18n/index.js';
import { esc, attr, icon, button } from '../ui/html.js';
import { state, caps } from '../app/state.js';
import { getExercise, localized, loadDetails, getDetails } from '../exercises/catalog.js';
import { bodyFigure } from '../body/body-map.js';
import { createPlayer, resolveSim } from '../motion/player.js';
import { prescription } from '../domain/prescription.js';
import { simAllowed } from '../domain/entitlements.js';
import { motionAllowed } from '../app/device.js';

let player = null;
const BREATH = { lower: 'in', return: 'in', lift: 'out', press: 'out', pull: 'out', hold: 'steady' };

function rangeText(p) {
  const r = ([a, b], unit) => (a === b ? `${a}${unit}` : `${a}–${b}${unit}`);
  return [
    t('exercise.rxSets', { range: r(p.sets, '') }),
    p.reps ? t('exercise.rxReps', { range: r(p.reps, '') }) : t('exercise.rxHold', { range: r(p.holdSeconds, ' s') }),
    t('exercise.rxRest', { range: p.restSeconds[1] >= 120 ? r(p.restSeconds.map(s => Math.round(s / 60)), ' min') : r(p.restSeconds, ' s') }),
  ];
}

function simPanel(e) {
  if (e.status !== 'verified') return `<div class="sim-empty">${icon('info')}<p>${t('exercise.unverifiedSim')}</p></div>`;
  if (!e.sim || !resolveSim(e.sim)) return `<div class="sim-empty">${icon('body')}<p>${t('exercise.noSim')}</p></div>`;
  const visual = state.profile.prefs?.trainingMode !== 'standard';
  const locked = !simAllowed(caps(), e);
  if (locked) return `<div class="sim-host locked" data-sim-host aria-hidden="true"></div>
    <div class="sim-lock"><p><strong>${t('exercise.lockedTitle')}</strong></p><p>${t('exercise.lockedText')}</p>${button(t('exercise.seePlans'), 'goto-plans', { icon: 'arrow', size: 'sm' })}</div>`;
  return `<div class="sim-host" data-sim-host role="img" aria-label="${attr(t('exercise.simAria', { name: localized(e.name) }))}"></div>
    <p class="sim-caption" aria-live="polite"><span data-phase>${t('exercise.phaseStart')}</span><span data-breath></span></p>
    <div class="sim-controls">
      ${visual && motionAllowed() ? button(t('exercise.pause'), 'sim-toggle', { icon: 'pause', size: 'sm', attrs: 'data-sim-toggle' }) : ''}
      ${button(t('exercise.startPos'), 'sim-seek', { size: 'sm', variant: 'ghost', attrs: 'data-p="0"' })}
      ${button(t('exercise.endPos'), 'sim-seek', { size: 'sm', variant: 'ghost', attrs: 'data-p="peak"' })}
    </div>
    <p class="help">${t('exercise.tempoNote')}</p>`;
}

export function render(route) {
  const e = getExercise(route.param);
  if (!e) return `<header class="page-head"><div><h1>${t('exercise.missingTitle')}</h1><p class="lead">${t('exercise.missingText')}</p></div></header>${button(t('nav.exercises'), 'goto-exercises', { icon: 'back' })}`;
  const d = getDetails(e.slug);
  const sex = state.profile.prefs?.bodyModel || 'male';
  const p = prescription({ goal: state.profile.goal, mechanic: e.mechanic, hold: e.hold });
  const L = v => esc(localized(v));
  const verified = e.status === 'verified';
  const muscleList = list => list.map(m => esc(t(`muscles.${m}`))).join(', ');
  return `<p class="crumb"><a class="link" href="#exercises">${icon('back')}<span>${t('nav.exercises')}</span></a></p>
    <header class="page-head"><div><h1>${L(e.name)}</h1>
      <p class="meta"><span class="badge">${esc(t(`equipment.${e.equipment}`))}</span><span class="badge">${t(`exercise.level.${e.level}`)}</span>
      ${verified ? `<span class="badge badge-success">${icon('check')}${t('exercise.verified')}</span>` : `<span class="badge badge-heat">${t('exercise.unverified')}</span>`}</p></div></header>
    <div class="grid-2 wide-left">
      <section class="panel sim-panel" aria-labelledby="sim-h"><h2 id="sim-h" class="sr-only">${t('exercise.simTitle')}</h2>${simPanel(e)}</section>
      <section class="panel" aria-labelledby="mus-h"><h2 id="mus-h">${t('exercise.musclesTitle')}</h2>
        <div class="figures">${bodyFigure({ view: 'front', sex, primary: e.primary, secondary: e.secondary, label: t('exercise.frontAria') })}${bodyFigure({ view: 'back', sex, primary: e.primary, secondary: e.secondary, label: t('exercise.backAria') })}</div>
        <dl class="legend"><div><dt><span class="swatch primary"></span>${t('exercises.primary')}</dt><dd>${muscleList(e.primary)}</dd></div>
        ${e.secondary.length ? `<div><dt><span class="swatch secondary"></span>${t('exercises.secondary')}</dt><dd>${muscleList(e.secondary)}</dd></div>` : ''}</dl>
        ${d?.caveat ? `<p class="footnote">${L(d.caveat)}</p>` : ''}</section>
    </div>
    ${verified && d ? `<div class="grid-2">
      <section class="panel" aria-labelledby="how-h"><h2 id="how-h">${t('exercise.howTitle')}</h2><ol class="steps">${(localizedList(d.steps)).map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        <h3 class="sub-h">${t('exercise.breathTitle')}</h3><p class="panel-text">${L(d.breathing)}</p></section>
      <section class="panel" aria-labelledby="mis-h"><h2 id="mis-h">${t('exercise.mistakesTitle')}</h2><ul class="bullets">${localizedList(d.mistakes).map(s => `<li>${esc(s)}</li>`).join('')}</ul>
        <h3 class="sub-h">${t('exercise.safetyTitle')}</h3><ul class="bullets safety">${d.safety.map(s => `<li>${L(s)}</li>`).join('')}</ul></section>
    </div>` : `<section class="panel"><h2>${t('exercise.unverifiedTitle')}</h2><p class="panel-text">${t('exercise.unverifiedText')}</p>
      <ul class="bullets safety"><li>${t('exercise.genericSafety1')}</li><li>${t('exercise.genericSafety2')}</li></ul></section>`}
    <section class="panel" aria-labelledby="rx-h"><div class="panel-head"><div><h2 id="rx-h">${t('exercise.rxTitle')}</h2><p class="panel-sub">${t('exercise.rxLead', { goal: t(`profile.goals.${state.profile.goal || 'general'}`) })}</p></div></div>
      <ul class="rx">${rangeText(p).map(x => `<li>${x}</li>`).join('')}</ul>
      <details class="why"><summary>${t('common.whyNumber')}</summary><p>${t('exercise.rxWhy')}</p></details></section>
    ${verified && d ? `<section class="panel" aria-labelledby="src-h"><h2 id="src-h">${t('exercise.sourcesTitle')}</h2>
      <ul class="sources">${d.sources.map(s => `<li><a class="link" href="${attr(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a> <span class="meta">${t('exercise.sourceCovers', { what: esc(s.covers), date: esc(s.checked) })}</span></li>`).join('')}</ul></section>` : ''}
    <p class="footnote disclaimer">${icon('info')} ${t('exercise.disclaimer')}</p>`;
}

function localizedList(v) { return v?.[document.documentElement.lang] || v?.en || []; }

export async function mount(route) {
  const e = getExercise(route.param);
  if (!e) return;
  if (e.status === 'verified' && !getDetails(e.slug)) {
    await loadDetails();
    const { renderRoute } = await import('../app/app.js');
    return renderRoute({ focus: false });
  }
  const host = document.querySelector('[data-sim-host]');
  if (!host) return;
  const animate = motionAllowed() && state.profile.prefs?.trainingMode !== 'standard' && !host.classList.contains('locked');
  const phaseEl = document.querySelector('[data-phase]'), breathEl = document.querySelector('[data-breath]');
  player = createPlayer(host, e.sim, {
    animate,
    onPhase: kind => {
      if (phaseEl) phaseEl.textContent = t(`exercise.phase.${kind}`);
      if (breathEl && BREATH[kind]) breathEl.textContent = t(`exercise.breath.${BREATH[kind]}`);
    },
  });
  if (!player) return;
  if (animate) player.play();
  else player.seekTime(peak(player));
}

const peak = p => { const i = p.pattern.phases.findIndex(ph => ph.kind === 'pause' || ph.kind === 'hold'); const before = i > 0 ? p.pattern.phases[i - 1].to : 0.5; return Math.min(0.99, before); };

export function unmount() { player?.destroy(); player = null; }

export const actions = {
  'sim-toggle': el => {
    if (!player) return;
    if (player.playing) { player.pause(); el.querySelector('span').textContent = t('exercise.play'); }
    else { player.play(); el.querySelector('span').textContent = t('exercise.pause'); }
  },
  'sim-seek': el => {
    if (!player) return;
    if (el.dataset.p === 'peak') player.seekTime(peak(player)); else player.seek(0);
    const toggle = document.querySelector('[data-sim-toggle] span');
    if (toggle) toggle.textContent = t('exercise.play');
  },
  'goto-plans': () => { location.hash = 'plans'; },
  'goto-exercises': () => { location.hash = 'exercises'; },
};
