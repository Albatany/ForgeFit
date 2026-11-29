import { t, plural } from '../i18n/index.js';
import { esc, attr, icon, empty, button } from '../ui/html.js';
import { state } from '../app/state.js';
import { $, $$ } from '../app/dom.js';
import { allExercises, localized, MUSCLE_GROUPS } from '../exercises/catalog.js';
import { bodyFigure } from '../body/body-map.js';

const PAGE = 40;
let shown = PAGE;

const matches = (e, q) => {
  const { group, muscle } = state.ui;
  if (muscle && !e.primary.includes(muscle) && !e.secondary.includes(muscle)) return false;
  if (!muscle && group !== 'all' && !MUSCLE_GROUPS[group].some(m => e.primary.includes(m))) return false;
  if (!q) return true;
  const hay = [localized(e.name), e.name.en, ...(e.aliases || []), t(`equipment.${e.equipment}`), e.equipment, ...e.primary.map(m => t(`muscles.${m}`))].join(' ').toLowerCase();
  return hay.includes(q);
};
// Exercises that work the chosen muscle as a main mover come first, then verified ones, then A to Z.
const rank = e => (state.ui.muscle && e.primary.includes(state.ui.muscle) ? 0 : 2) + (e.status === 'verified' ? 0 : 1);

function filtered() {
  const q = state.ui.search.trim().toLowerCase();
  return allExercises().filter(e => matches(e, q)).sort((a, b) => rank(a) - rank(b) || localized(a.name).localeCompare(localized(b.name)));
}

export function results() {
  const list = filtered();
  if (!list.length) return empty({ title: t('exercises.emptyTitle'), text: t('exercises.emptyText'), art: 'search' });
  const page = list.slice(0, shown);
  return `<p class="meta">${plural('exercises.count', list.length)}</p>
    <ul class="exercise-grid">${page.map(e => `<li><a class="panel exercise-card" href="#exercise/${attr(e.slug)}">
    <div class="exercise-top"><h3>${esc(localized(e.name))}</h3>${e.status === 'verified' ? `<span class="badge badge-success" title="${attr(t('exercise.verified'))}">${icon('check')}<span class="sr-only">${t('exercise.verified')}</span></span>` : ''}</div>
    <p class="muscles"><span class="badge badge-heat">${e.primary.map(m => esc(t(`muscles.${m}`))).join(', ')}</span><small>${esc(t(`equipment.${e.equipment}`))}${e.sim ? `, ${t('exercises.hasSim')}` : ''}</small></p></a></li>`).join('')}</ul>
    ${list.length > shown ? `<div class="more-row">${button(t('exercises.showMore', { count: Math.min(PAGE, list.length - shown) }), 'exercise-more', { icon: 'plus' })}</div>` : ''}`;
}

function picker() {
  const sex = state.profile.prefs?.bodyModel || 'male';
  const sel = state.ui.muscle;
  return `<section class="panel picker-panel" aria-labelledby="map-h"><div class="panel-head"><div><h2 id="map-h">${t('exercises.mapTitle')}</h2><p class="panel-sub">${t('exercises.mapLead')}</p></div>
      ${sel ? button(t('exercises.clearMuscle', { muscle: t(`muscles.${sel}`) }), 'muscle-clear', { icon: 'close', size: 'sm', variant: 'ghost' }) : ''}</div>
    <div class="figures" data-map>${bodyFigure({ view: 'front', sex, selected: sel, label: t('exercise.frontAria') })}${bodyFigure({ view: 'back', sex, selected: sel, label: t('exercise.backAria') })}</div>
    <div class="chips muscle-chips" role="group" aria-label="${attr(t('exercises.muscleAria'))}">${['chest', 'shoulders', 'biceps', 'triceps', 'forearms', 'abdominals', 'traps', 'lats', 'middle back', 'lower back', 'glutes', 'quadriceps', 'hamstrings', 'adductors', 'abductors', 'calves', 'neck'].map(m =>
      `<button type="button" class="chip" data-action="muscle-pick" data-muscle="${attr(m)}" aria-pressed="${sel === m}">${esc(t(`muscles.${m}`))}</button>`).join('')}</div></section>`;
}

export function render() {
  shown = PAGE;
  return `<header class="page-head"><div><h1>${t('exercises.title')}</h1><p class="lead">${plural('exercises.lead', allExercises().length)}</p></div></header>
    ${picker()}
    <div class="toolbar"><div class="search">${icon('search')}<input type="search" data-input="exercise-search" aria-label="${attr(t('exercises.searchAria'))}" placeholder="${attr(t('exercises.search'))}" value="${attr(state.ui.search)}"></div></div>
    ${state.ui.muscle ? '' : `<div class="chips" role="group" aria-label="${attr(t('exercises.filterAria'))}">${['all', ...Object.keys(MUSCLE_GROUPS)].map(g =>
      `<button type="button" class="chip" data-action="exercise-group" data-group="${g}" aria-pressed="${state.ui.group === g}">${t(`exercises.groups.${g}`)}</button>`).join('')}</div>`}
    <div id="exercise-results" aria-live="polite">${results()}</div>`;
}

const refreshList = () => { shown = PAGE; $('#exercise-results').innerHTML = results(); };
const pickMuscle = async muscle => {
  state.ui.muscle = state.ui.muscle === muscle ? null : muscle;
  const { renderRoute } = await import('../app/app.js');
  renderRoute({ focus: false });
  $('#exercise-results')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
};

export function mount() {
  // Pointer users can tap the figure; keyboard and screen-reader users have the chips with the same effect.
  $('[data-map]')?.addEventListener('click', event => {
    const region = event.target.closest('[data-muscle]');
    if (region) pickMuscle(region.dataset.muscle);
  });
}

export const actions = {
  'exercise-group': el => {
    state.ui.group = el.dataset.group;
    $$('[data-action="exercise-group"]').forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    refreshList();
  },
  'muscle-pick': el => pickMuscle(el.dataset.muscle),
  'muscle-clear': () => pickMuscle(state.ui.muscle),
  'exercise-more': () => { shown += PAGE; $('#exercise-results').innerHTML = results(); },
};
export const inputs = {
  'exercise-search': el => { state.ui.search = el.value; refreshList(); },
};
