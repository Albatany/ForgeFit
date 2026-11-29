import { t, setLocale, getLocale } from '../i18n/index.js';
import { icon, esc, attr, initials, button, dateLabel } from '../ui/html.js';
import { state, reload, resetState } from './state.js';
import { $, $$, toast, initModal, openModal, closeModal, runConfirm } from './dom.js';
import { listProfiles, openRepo, getSetting, setSetting, getProfileMeta, updateProfileMeta } from '../data/registry.js';
import { applyMotion } from './device.js';
import { loadCatalog } from '../exercises/catalog.js';
import * as overview from '../screens/overview.js';
import * as workouts from '../screens/workouts.js';
import * as logger from '../screens/logger.js';
import * as activity from '../screens/activity.js';
import * as progress from '../screens/progress.js';
import * as exercises from '../screens/exercises.js';
import * as settings from '../screens/settings.js';
import * as profiles from '../screens/profiles.js';
import * as about from '../screens/about.js';
import * as exercise from '../screens/exercise.js';
import * as nutrition from '../screens/nutrition.js';
import * as cardio from '../screens/cardio.js';
import * as summary from '../screens/summary.js';
import * as achievements from '../screens/achievements.js';
import * as plans from '../screens/plans.js';
import * as account from '../screens/account.js';
import * as leaderboard from '../screens/leaderboard.js';
import { queueSession, queueDelete, flushOutbox } from '../cloud/leaderboard.js';
import { captureAuthRedirect, takeHandoff } from '../cloud/redirect.js';
import { loadEntitlement, refreshEntitlement, linked } from '../cloud/session.js';
import { renewalNotice } from '../domain/renewal.js';
import { checkAchievements } from './achievements.js';
import { UserError } from './errors.js';
export { UserError };

const screens = { overview, workouts, activity, progress, exercises, settings, about, exercise, nutrition, achievements, plans, account, leaderboard };
const modules = [overview, workouts, logger, activity, progress, exercises, settings, profiles, about, exercise, nutrition, cardio, plans, account, leaderboard];
const NAV = [
  ['overview', 'grid'], ['workouts', 'dumbbell'], ['exercises', 'book'], ['progress', 'chart'], ['activity', 'clock'], ['nutrition', 'heart'], ['achievements', 'trophy'], ['leaderboard', 'users'],
];
const MOBILE_NAV = ['overview', 'workouts', 'exercises', 'progress'];
const MORE = [['activity', 'clock'], ['nutrition', 'heart'], ['achievements', 'trophy'], ['leaderboard', 'users'], ['account', 'user'], ['settings', 'settings'], ['about', 'info']];

export function currentRoute() {
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  return { name: screens[name] ? name : 'overview', param: rest.join('/') || null, known: !name || Boolean(screens[name]) };
}
export const navigate = (name, param) => { location.hash = param ? `${name}/${param}` : name; };

function sidebar(route) {
  const link = ([name, ic]) => `<a href="#${name}" class="nav-link${route.name === name ? ' active' : ''}"${route.name === name ? ' aria-current="page"' : ''}>${icon(ic)}<span>${t(`nav.${name}`)}</span></a>`;
  const name = state.meta?.displayName || '';
  return `<aside class="sidebar" aria-label="${t('nav.main')}">
    <a class="brand" href="#overview" aria-label="ForgeFit">${brandMark()}</a>
    <nav class="nav-group" aria-label="${t('nav.groupTrain')}">${NAV.map(link).join('')}</nav>
    <nav class="nav-group" aria-label="${t('nav.groupYou')}">${link(['account', 'user'])}${link(['settings', 'settings'])}${link(['about', 'info'])}</nav>
    <div class="sidebar-foot">
      <span class="avatar" aria-hidden="true">${esc(initials(name))}</span>
      <span class="who"><strong>${esc(name)}</strong><small>${t('nav.profile')}</small></span>
      <button type="button" class="icon-btn" data-action="switch-profile" aria-label="${t('nav.switchProfile')}">${icon('users')}</button>
    </div>
  </aside>`;
}

function bottomBar(route) {
  const tab = name => {
    const ic = NAV.find(n => n[0] === name)[1];
    return `<a href="#${name}" class="tab${route.name === name ? ' active' : ''}"${route.name === name ? ' aria-current="page"' : ''}>${icon(ic)}<span>${t(`nav.${name}`)}</span></a>`;
  };
  const moreActive = MORE.some(([n]) => n === route.name);
  return `<nav class="tabbar" aria-label="${t('nav.main')}">${MOBILE_NAV.map(tab).join('')}
    <button type="button" class="tab${moreActive ? ' active' : ''}" data-action="open-more" aria-haspopup="dialog">${icon('more')}<span>${t('nav.more')}</span></button></nav>`;
}

export const brandMark = () => `<img src="./icons/icon.svg" alt="" width="36" height="36"><span class="wordmark">forge<span>fit</span></span>`;

function topbar(route) {
  return `<header class="topbar">
    <a class="brand brand-compact" href="#overview" aria-label="ForgeFit">${brandMark()}</a>
    <p class="topbar-title">${t(`nav.${route.name}`)}</p>
    <div class="topbar-actions">${button(t('nav.logWeight'), 'weight', { icon: 'plus', variant: 'ghost', size: 'sm' })}</div>
  </header>`;
}

function draftBanner() {
  if (!state.draft) return '';
  return `<div class="banner banner-live" role="status"><div><p>${t('logger.banner', { name: esc(state.draft.name) })}</p><small>${t('logger.bannerNote')}</small></div>
    ${button(t('common.resume'), 'resume-workout', { icon: 'arrow', variant: 'primary', size: 'sm' })}</div>`;
}

// A paid plan that will not renew by itself gets one calm reminder, on the screens where it matters.
function renewalBanner(route) {
  if (!['overview', 'plans', 'account'].includes(route.name)) return '';
  const n = renewalNotice(state.entitlement);
  if (!n) return '';
  const vars = { plan: t(`plans.name.${state.entitlement.plan}`), date: dateLabel((n.until || n.on).slice(0, 10)) };
  return `<div class="banner banner-live" role="status"><p>${t(n.kind === 'grace' ? 'plans.graceBanner' : 'plans.reminderBanner', vars)}</p>
    ${route.name === 'plans' ? '' : `<a class="btn btn-primary btn-sm" href="#plans">${t('plans.renewNow')}</a>`}</div>`;
}

export function renderShell() {
  const route = currentRoute();
  $('#app').innerHTML = `<div class="shell">${sidebar(route)}<div class="main">${topbar(route)}
    <div class="offline-banner" role="status" ${navigator.onLine ? 'hidden' : ''}>${icon('wifiOff')}<span>${t('offline.banner')}</span></div>
    <main id="content" class="content" tabindex="-1"></main>
    <footer class="foot"><span>${t('app.footer')}</span></footer></div>${bottomBar(route)}</div>`;
  renderRoute({ focus: false });
}

let current = null;
export function renderRoute({ focus = true } = {}) {
  if (!state.repo) return;
  const route = currentRoute();
  if (!route.known) { location.replace('#overview'); return; }
  const screen = screens[route.name];
  current?.unmount?.();
  current = screen;
  document.title = `${t(`nav.${route.name === 'exercise' ? 'exercises' : route.name}`)} | ForgeFit`;
  const content = $('#content');
  content.innerHTML = draftBanner() + renewalBanner(route) + screen.render(route);
  $$('.nav-link, .tab').forEach(el => {
    const navName = route.name === 'exercise' ? 'exercises' : route.name;
    const active = el.getAttribute('href') === `#${navName}` || (el.dataset.action === 'open-more' && MORE.some(([n]) => n === route.name));
    el.classList.toggle('active', active);
    if (el.tagName === 'A') { if (active) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current'); }
  });
  const title = $('.topbar-title'); if (title) title.textContent = t(`nav.${route.name === 'exercise' ? 'exercises' : route.name}`);
  screen.mount?.(route);
  if (focus) { content.focus({ preventScroll: true }); window.scrollTo(0, 0); }
}

export async function refresh() {
  await reload();
  renderRoute({ focus: false });
}

export async function openProfile(id) {
  const meta = await getProfileMeta(id);
  if (!meta) return showProfiles();
  resetState();
  state.profileId = id; state.meta = meta; state.repo = await openRepo(id);
  await reload();
  await loadEntitlement().catch(() => { state.entitlement = null; });
  await setSetting('activeProfileId', id);
  await updateProfileMeta(id, { lastOpenedAt: new Date().toISOString() });
  applyMotion(state.profile.prefs?.motion);
  if (!location.hash) location.replace('#overview');
  renderShell();
  syncCloud(id);
  // Recomputed from the whole history on every open, so imports and app updates award what was already earned.
  const { newUnlocks } = await checkAchievements();
  if (newUnlocks.length) toast(t('ach.fromHistory', { count: newUnlocks.length }));
}

// Cloud work never blocks opening a profile: the cached plan shows first, a fresh one replaces it when it arrives.
async function syncCloud(id) {
  const handoff = takeHandoff();
  if (handoff) { await account.handleEmailLink(handoff).catch(showError); return; }
  if (!linked() || navigator.onLine === false) return;
  flushOutbox().catch(() => null);
  const before = state.entitlement?.plan;
  await refreshEntitlement().catch(() => null);
  if (state.profileId === id && state.entitlement?.plan !== before) renderRoute({ focus: false });
}

export async function showProfiles() {
  resetState();
  closeModal();
  const all = await listProfiles();
  if (!all.length) return profiles.renderWelcome();
  return profiles.renderPicker(all);
}

export async function lockOrOpen(id) {
  const meta = await getProfileMeta(id);
  if (!meta) return showProfiles();
  if (meta.pin) return profiles.renderLock(meta);
  return openProfile(id);
}

const actions = Object.assign({}, ...modules.map(m => m.actions || {}), {
  'close-modal': () => closeModal(),
  'confirm-run': (el) => runConfirm(el),
  'switch-profile': () => showProfiles(),
  'open-more': () => openMore(),
});
const submits = Object.assign({}, ...modules.map(m => m.submits || {}));
const inputs = Object.assign({}, ...modules.map(m => m.inputs || {}));

function openMore() {
  openModal({ title: t('nav.more'), body: `<nav class="more-list" aria-label="${t('nav.more')}">${MORE.map(([n, ic]) => `<a href="#${n}" data-action="close-modal">${icon(ic)}<span>${t(`nav.${n}`)}</span>${icon('chevron')}</a>`).join('')}
    <button type="button" data-action="switch-profile">${icon('users')}<span>${t('nav.switchProfile')}</span>${icon('chevron')}</button></nav>` });
}

function showError(error, form) {
  const message = error?.message || t('errors.generic');
  const slot = form?.querySelector('.form-error') || $('#modal[open] .form-error');
  if (slot) slot.textContent = message; else toast(message, { error: true });
  if (!(error instanceof UserError)) console.error(error);
}

function bindEvents() {
  document.addEventListener('click', async event => {
    const el = event.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.action];
    if (!fn) return;
    if (el.tagName === 'A' && el.dataset.action === 'close-modal') { closeModal(); return; }
    event.preventDefault();
    try { await fn(el, event); } catch (error) { showError(error); }
  });
  document.addEventListener('submit', async event => {
    const form = event.target.closest('form[data-form]');
    if (!form) return;
    event.preventDefault();
    const submit = form.querySelector('[type=submit]');
    if (submit?.disabled) return;
    const error = form.querySelector('.form-error');
    if (error) error.textContent = '';
    if (submit) submit.disabled = true;
    try { await submits[form.dataset.form](form, Object.fromEntries(new FormData(form))); }
    catch (err) { showError(err, form); }
    finally { if (submit?.isConnected) submit.disabled = false; }
  });
  document.addEventListener('input', event => {
    const key = event.target.dataset.input;
    if (key && inputs[key]) inputs[key](event.target, event);
  });
  document.addEventListener('change', event => {
    const key = event.target.dataset.change;
    if (key && inputs[key]) inputs[key](event.target, event);
  });
  // Navigating away (links, back/forward) closes any open dialog; the workout draft is already saved.
  window.addEventListener('hashchange', () => { if (state.repo) { closeModal(); renderRoute(); } });
  const online = () => { const b = $('.offline-banner'); if (b) b.hidden = navigator.onLine; if (navigator.onLine && state.profileId) syncCloud(state.profileId); };
  window.addEventListener('online', online);
  window.addEventListener('offline', online);
  window.addEventListener('beforeunload', event => { if (state.draft) { event.preventDefault(); event.returnValue = ''; } });
}

export async function boot() {
  captureAuthRedirect();
  initModal();
  bindEvents();
  summary.listen();
  // Opted-in sessions go to the leaderboard queue; failures stay queued and never block logging.
  document.addEventListener('forgefit:session-saved', e => { queueSession(e.detail.id).catch(() => null); });
  document.addEventListener('forgefit:session-deleted', e => { queueDelete(e.detail.id).catch(() => null); });
  for (const name of ['forgefit:weight-saved', 'forgefit:profile-saved', 'forgefit:imported', 'forgefit:sample-added']) {
    document.addEventListener(name, async () => { const { newUnlocks } = await checkAchievements(); achievements.showUnlocks(newUnlocks); });
  }
  try {
    setLocale((await getSetting('locale')) || 'en');
    await loadCatalog();
    applyMotion(await getSetting('motion'));
    const active = await getSetting('activeProfileId');
    const all = await listProfiles();
    if (active && all.some(p => p.id === active)) await lockOrOpen(active);
    else if (all.length === 1 && !all[0].pin) await openProfile(all[0].id);
    else await showProfiles();
  } catch (error) {
    console.error(error);
    $('#app').innerHTML = `<main id="content" class="boot"><h1>${t('errors.storage')}</h1>${button(t('common.retry'), 'reload', { variant: 'primary' })}</main>`;
  }
}
actions.reload = () => location.reload();

export async function changeLocale(code) {
  setLocale(code);
  await setSetting('locale', getLocale());
  if (state.repo) renderShell();
}
export { attr };
