import { t, locales, getLocale } from '../i18n/index.js';
import { esc, attr, icon, button, dateLabel } from '../ui/html.js';
import { state } from '../app/state.js';
import { refresh, renderRoute, changeLocale, showProfiles, UserError } from '../app/app.js';
import { $, openModal, closeModal, toast, confirmDialog } from '../app/dom.js';
import { exportProfile, importBackup } from '../data/backup.js';
import { updateProfileMeta, deleteProfile, getProfileMeta, setSetting } from '../data/registry.js';
import { hashPin } from '../data/pin.js';
import { applyMotion, detectLowPower, readDevice } from '../app/device.js';
import { LIMITS, clipText, inRange } from '../domain/limits.js';
import { samplePlans, sampleSessions, sampleWeights } from '../domain/sample.js';
import { todayLocal } from '../domain/stats.js';

const GOALS = ['lose', 'gain', 'maintain', 'strength', 'endurance', 'general'];
const ACTIVITY = ['sedentary', 'light', 'moderate', 'active', 'very_active'];
const opt = (value, label, current) => `<option value="${attr(value)}"${String(current ?? '') === String(value) ? ' selected' : ''}>${esc(label)}</option>`;
const num = (id, name, label, value, [min, max], step = 1, help = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" name="${name}" type="number" inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${attr(value ?? '')}"${help ? ` aria-describedby="${id}-help"` : ''}>${help ? `<p class="help" id="${id}-help">${help}</p>` : ''}</div>`;

export function profileFields(p = {}, { includeWeight = false } = {}) {
  const year = new Date().getFullYear();
  return `<div class="form-grid">
    <div class="field"><label for="pf-name">${t('profile.name')}</label><input id="pf-name" name="displayName" maxlength="60" required value="${attr(p.displayName ?? '')}" placeholder="${attr(t('profile.namePlaceholder'))}" autocomplete="nickname"></div>
    <div class="field"><label for="pf-sex">${t('profile.sex')}</label><select id="pf-sex" name="sex" aria-describedby="pf-sex-help">${opt('', t('profile.sexUnset'), p.sex)}${opt('female', t('profile.sexFemale'), p.sex)}${opt('male', t('profile.sexMale'), p.sex)}</select><p class="help" id="pf-sex-help">${t('profile.sexHelp')}</p></div>
    ${num('pf-year', 'birthYear', `${t('profile.birthYear')} <span class="opt">(${t('common.optional')})</span>`, p.birthYear, [year - 100, year - 10])}
    ${num('pf-height', 'heightCm', `${t('profile.height')} (${t('profile.heightUnit')}) <span class="opt">(${t('common.optional')})</span>`, p.heightCm, LIMITS.heightCm)}
    ${includeWeight ? num('pf-weight', 'weightKg', `${t('profile.weight')} (${t('common.kg')}) <span class="opt">(${t('common.optional')})</span>`, '', LIMITS.bodyWeightKg, 0.05) : ''}
    <div class="field"><label for="pf-goal">${t('profile.goal')}</label><select id="pf-goal" name="goal">${GOALS.map(g => opt(g, t(`profile.goals.${g}`), p.goal ?? 'general')).join('')}</select></div>
    <div class="field"><label for="pf-activity">${t('profile.activity')}</label><select id="pf-activity" name="activityLevel">${ACTIVITY.map(a => opt(a, t(`profile.activityLevels.${a}`), p.activityLevel ?? 'moderate')).join('')}</select></div>
    ${num('pf-goalw', 'weeklyGoal', t('profile.weeklyGoal'), p.weeklyGoal ?? 4, LIMITS.weeklyGoal, 1, t('profile.weeklyGoalHelp'))}
    ${num('pf-target', 'targetWeightKg', `${t('profile.targetWeight')} (${t('common.kg')}) <span class="opt">(${t('common.optional')})</span>`, p.targetWeightKg, LIMITS.bodyWeightKg, 0.05, t('profile.targetWeightHelp'))}
    ${includeWeight ? '' : num('pf-bf', 'bodyFatPct', `${t('profile.bodyFat')} (%) <span class="opt">(${t('common.optional')})</span>`, p.bodyFatPct, LIMITS.bodyFatPct, 0.5, t('profile.bodyFatHelp'))}
  </div>`;
}

// Turns form strings into a validated profile patch. Empty optional fields become null.
export function readProfile(data) {
  const year = new Date().getFullYear();
  const optional = (value, range, label) => {
    if (value === '' || value == null) return null;
    const n = Number(String(value).replace(',', '.'));
    if (!inRange(n, range)) throw new UserError(`${label}: ${t('errors.range', { min: range[0], max: range[1] })}`);
    return n;
  };
  const displayName = clipText(data.displayName, 60);
  if (!displayName) throw new UserError(t('profile.nameRequired'));
  const weeklyGoal = Number(data.weeklyGoal || 4);
  if (!inRange(weeklyGoal, LIMITS.weeklyGoal)) throw new UserError(`${t('profile.weeklyGoal')}: ${t('errors.range', { min: 1, max: 7 })}`);
  return {
    displayName, weeklyGoal: Math.round(weeklyGoal),
    sex: data.sex === 'male' || data.sex === 'female' ? data.sex : null,
    birthYear: optional(data.birthYear, [year - 100, year - 10], t('profile.birthYear')),
    heightCm: optional(data.heightCm, LIMITS.heightCm, t('profile.height')),
    goal: GOALS.includes(data.goal) ? data.goal : 'general',
    activityLevel: ACTIVITY.includes(data.activityLevel) ? data.activityLevel : 'moderate',
    targetWeightKg: optional(data.targetWeightKg, LIMITS.bodyWeightKg, t('profile.targetWeight')),
    ...(data.bodyFatPct !== undefined ? { bodyFatPct: optional(data.bodyFatPct, LIMITS.bodyFatPct, t('profile.bodyFat')) } : {}),
    ...(data.weightKg !== undefined ? { weightKg: optional(data.weightKg, LIMITS.bodyWeightKg, t('profile.weight')) } : {}),
  };
}

async function storageStatus() {
  if (!navigator.storage?.persisted) return t('settings.storageUnknown');
  return (await navigator.storage.persisted()) ? t('settings.storagePersisted') : t('settings.storageNotPersisted');
}

export function render() {
  const p = { ...state.profile, displayName: state.meta.displayName };
  const prefs = p.prefs || {};
  const lowAuto = detectLowPower(readDevice()).auto;
  const last = state.meta.lastBackupAt;
  return `<header class="page-head"><div><h1>${t('settings.title')}</h1><p class="lead">${t('settings.lead')}</p></div></header>
    <div class="settings">
    <section class="panel" aria-labelledby="s-profile"><div class="panel-head"><div><h2 id="s-profile">${t('settings.profileTitle')}</h2><p class="panel-sub">${t('settings.profileLead')}</p></div></div>
      <form data-form="profile" novalidate>${profileFields(p)}<p class="form-error" role="alert"></p><button class="btn btn-secondary" type="submit">${icon('check')}<span>${t('common.saveChanges')}</span></button></form></section>

    <section class="panel" aria-labelledby="s-prefs"><div class="panel-head"><h2 id="s-prefs">${t('settings.prefsTitle')}</h2></div>
      <form data-form="prefs" novalidate><div class="form-grid">
        <div class="field"><label for="pr-lang">${t('settings.language')}</label><select id="pr-lang" name="locale">${locales.map(l => opt(l.code, l.name, getLocale())).join('')}</select></div>
        <div class="field"><label for="pr-mode">${t('settings.trainingMode')}</label><select id="pr-mode" name="trainingMode" aria-describedby="pr-mode-help">${opt('visual', t('settings.modeVisual'), prefs.trainingMode)}${opt('standard', t('settings.modeStandard'), prefs.trainingMode)}</select><p class="help" id="pr-mode-help">${t('settings.modeHelp')}</p></div>
        <div class="field"><label for="pr-motion">${t('settings.motion')}</label><select id="pr-motion" name="motion" aria-describedby="pr-motion-help">${opt('auto', t('settings.motionAuto'), prefs.motion)}${opt('on', t('settings.motionOn'), prefs.motion)}${opt('low', t('settings.motionLow'), prefs.motion)}</select><p class="help" id="pr-motion-help">${lowAuto ? t('settings.motionDetected') : t('settings.motionHelp')}</p></div>
        <div class="field"><label for="pr-body">${t('settings.bodyModel')}</label><select id="pr-body" name="bodyModel">${opt('female', t('profile.sexFemale'), prefs.bodyModel)}${opt('male', t('profile.sexMale'), prefs.bodyModel)}</select></div>
      </div><p class="form-error" role="alert"></p><button class="btn btn-secondary" type="submit">${icon('check')}<span>${t('common.save')}</span></button></form></section>

    <section class="panel" aria-labelledby="s-data"><div class="panel-head"><h2 id="s-data">${t('settings.dataTitle')}</h2></div>
      <p class="panel-text">${t('settings.dataLead')}</p>
      <p class="meta">${last ? t('settings.lastBackup', { date: dateLabel(last.slice(0, 10)) }) : t('settings.lastBackupNever')}</p>
      <div class="actions">${button(t('settings.export'), 'export', { icon: 'download', variant: 'secondary' })}
        <label class="btn btn-secondary file-btn">${icon('upload')}<span>${t('settings.import')}</span><input type="file" accept="application/json,.json" data-change="import-file" class="sr-only"></label></div>
      <p class="help">${t('settings.importHelp')}</p>
      <h3 class="sub-h">${t('settings.storageTitle')}</h3><p class="meta" id="storage-status">…</p>
      <div class="actions">${navigator.storage?.persist ? button(t('settings.storageAsk'), 'persist', { icon: 'shield', variant: 'ghost', size: 'sm' }) : ''}</div></section>

    <section class="panel" aria-labelledby="s-profiles"><div class="panel-head"><div><h2 id="s-profiles">${t('settings.profilesTitle')}</h2><p class="panel-sub">${t('settings.profilesLead')}</p></div></div>
      <div class="actions">${button(t('nav.switchProfile'), 'switch-profile', { icon: 'users' })}
        ${button(state.meta.pin ? t('settings.pinChange') : t('settings.pinSet'), 'pin', { icon: 'lock' })}
        ${state.meta.pin ? button(t('settings.pinRemove'), 'pin-off', { variant: 'ghost' }) : ''}
        ${button(t('settings.deleteProfile'), 'delete-profile', { icon: 'trash', variant: 'danger-ghost' })}</div></section>
    </div>`;
}

export async function mount() {
  const el = $('#storage-status');
  if (el) el.textContent = await storageStatus();
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function addSampleData() {
  if (state.profile.demoLoaded) return toast(t('settings.demoAlready'));
  const today = todayLocal();
  const plans = [];
  for (const p of samplePlans({ push: 'Push strength', pull: 'Pull build', legs: 'Legs foundation' })) plans.push(await state.repo.plans.save(p));
  for (const s of sampleSessions(plans, today, t('common.sample'))) await state.repo.sessions.save({ ...s, planId: plans.find(p => p.name === s.name)?.id });
  for (const w of sampleWeights(today)) await state.repo.weights.upsert(w);
  await state.repo.profile.update({ demoLoaded: true });
  closeModal();
  await refresh();
  toast(t('settings.demoDone'));
  document.dispatchEvent(new CustomEvent('forgefit:sample-added'));
}

export const actions = {
  demo: () => confirmDialog({ title: t('settings.demoTitle'), text: t('settings.demoText'), confirmLabel: t('overview.sampleButton'), danger: false, onConfirm: addSampleData }),
  async export() {
    const data = await exportProfile(state.repo);
    download(`forgefit-${state.meta.displayName.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() || 'profile'}-${todayLocal()}.json`, JSON.stringify(data, null, 2));
    const at = new Date().toISOString();
    await updateProfileMeta(state.profileId, { lastBackupAt: at });
    state.meta.lastBackupAt = at;
    toast(t('settings.exportDone'));
    renderRoute({ focus: false });
  },
  async persist() {
    await navigator.storage.persist();
    $('#storage-status').textContent = await storageStatus();
  },
  pin: () => openModal({ title: t('settings.pinTitle'), subtitle: t('settings.pinLead'), body: `<form data-form="pin" novalidate><div class="form-grid">
    <div class="field"><label for="pin-a">${t('settings.pinNew')}</label><input id="pin-a" name="a" type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]{4,8}" maxlength="8" required autofocus></div>
    <div class="field"><label for="pin-b">${t('settings.pinRepeat')}</label><input id="pin-b" name="b" type="password" inputmode="numeric" autocomplete="new-password" pattern="[0-9]{4,8}" maxlength="8" required></div></div>
    <p class="form-error" role="alert"></p><div class="modal-actions">${button(t('common.cancel'), 'close-modal', { variant: 'ghost' })}<button class="btn btn-primary" type="submit">${icon('lock')}<span>${t('common.save')}</span></button></div></form>` }),
  'pin-off': async () => { await updateProfileMeta(state.profileId, { pin: null }); state.meta.pin = null; renderRoute({ focus: false }); toast(t('settings.pinRemoved')); },
  'delete-profile': () => confirmDialog({
    title: t('settings.deleteTitle', { name: esc(state.meta.displayName) }), text: t('settings.deleteText'), confirmLabel: t('settings.deleteProfile'),
    extra: `<div class="field"><label for="del-name">${t('settings.deleteConfirm')}</label><input id="del-name" autocomplete="off"></div>`,
    onConfirm: async () => {
      if ($('#del-name').value.trim() !== state.meta.displayName.trim()) { $('#modal .form-error').textContent = t('settings.deleteConfirm'); return; }
      await deleteProfile(state.profileId);
      closeModal();
      toast(t('settings.deleted'));
      await showProfiles();
    },
  }),
};

export const submits = {
  async profile(_form, data) {
    const patch = readProfile(data);
    const { displayName, ...rest } = patch;
    await state.repo.profile.update({ ...rest, displayName });
    await updateProfileMeta(state.profileId, { displayName });
    state.meta = await getProfileMeta(state.profileId);
    await refresh();
    document.dispatchEvent(new CustomEvent('forgefit:profile-saved'));
    toast(t('settings.saved'));
  },
  async prefs(_form, data) {
    const prefs = { trainingMode: data.trainingMode === 'standard' ? 'standard' : 'visual', motion: ['auto', 'on', 'low'].includes(data.motion) ? data.motion : 'auto', bodyModel: data.bodyModel === 'female' ? 'female' : 'male' };
    await state.repo.profile.update({ prefs });
    await setSetting('motion', prefs.motion);
    applyMotion(prefs.motion);
    await refresh();
    if (data.locale !== getLocale()) await changeLocale(data.locale);
    toast(t('settings.prefsSaved'));
  },
  async pin(_form, data) {
    if (!/^\d{4,8}$/.test(data.a)) throw new UserError(t('settings.pinInvalid'));
    if (data.a !== data.b) throw new UserError(t('settings.pinMismatch'));
    const pin = await hashPin(data.a);
    await updateProfileMeta(state.profileId, { pin });
    state.meta.pin = pin;
    closeModal();
    renderRoute({ focus: false });
    toast(t('settings.pinSaved'));
  },
};

export const inputs = {
  async 'import-file'(el) {
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    try {
      const result = await importBackup(state.repo, JSON.parse(await file.text()), { mode: 'merge' });
      await refresh();
      document.dispatchEvent(new CustomEvent('forgefit:imported'));
      const summary = t('settings.importDone', result);
      if (result.warnings.length) openModal({ title: summary, body: `<p class="modal-text">${t('settings.importWarnings')}</p><ul class="warning-list">${result.warnings.slice(0, 30).map(w => `<li>${esc(w)}</li>`).join('')}</ul><div class="modal-actions">${button(t('common.done'), 'close-modal', { variant: 'primary' })}</div>` });
      else toast(summary);
    } catch (error) {
      toast(t('settings.importFailed', { reason: error instanceof SyntaxError ? 'not valid JSON' : error.message }), { error: true });
    }
  },
};
