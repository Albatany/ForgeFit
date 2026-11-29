import { t } from '../i18n/index.js';
import { esc, attr, icon, button, mascot, initials } from '../ui/html.js';
import { $, openModal, closeModal, toast } from '../app/dom.js';
import { openProfile, brandMark, UserError } from '../app/app.js';
import { createProfile, openRepo, getProfileMeta, deleteProfile } from '../data/registry.js';
import { verifyPin } from '../data/pin.js';
import { importBackup, detectBackup } from '../data/backup.js';
import { profileFields, readProfile } from './settings.js';
import { todayLocal } from '../domain/stats.js';

const createForm = () => `<form data-form="create-profile" novalidate>${profileFields({}, { includeWeight: true })}
  <p class="form-error" role="alert"></p><button class="btn btn-primary btn-lg" type="submit">${icon('arrow')}<span>${t('welcome.submit')}</span></button></form>`;

export function renderWelcome() {
  document.title = 'ForgeFit';
  $('#app').innerHTML = `<main id="content" class="welcome" tabindex="-1">
    <section class="welcome-intro"><a class="brand" href="#" aria-label="ForgeFit">${brandMark()}</a>
      ${mascot('lg', '')}<h1>${t('welcome.title')}</h1><p class="lead">${t('welcome.lead')}</p><p class="meta">${icon('shield')} ${t('welcome.privacy')}</p></section>
    <section class="panel welcome-form" aria-labelledby="create-h"><h2 id="create-h">${t('welcome.createTitle')}</h2><p class="panel-sub">${t('welcome.createLead')}</p>${createForm()}
      <hr><h3>${t('welcome.importTitle')}</h3><p class="panel-sub">${t('welcome.importLead')}</p>
      <label class="btn btn-secondary file-btn">${icon('upload')}<span>${t('welcome.importButton')}</span><input type="file" accept="application/json,.json" data-change="welcome-import" class="sr-only"></label></section>
  </main>`;
  $('#pf-name')?.focus();
}

export function renderPicker(all) {
  document.title = `${t('profiles.pickTitle')} | ForgeFit`;
  $('#app').innerHTML = `<main id="content" class="picker" tabindex="-1"><a class="brand" href="#" aria-label="ForgeFit">${brandMark()}</a>
    <h1>${t('profiles.pickTitle')}</h1><p class="lead">${t('profiles.pickLead')}</p>
    <ul class="profile-list">${all.map(p => `<li><button type="button" class="profile-card" data-action="pick-profile" data-id="${attr(p.id)}">
      <span class="avatar avatar-lg" aria-hidden="true">${esc(initials(p.displayName))}</span><strong>${esc(p.displayName)}</strong>${p.pin ? `<small>${icon('lock')} ${t('profiles.locked')}</small>` : ''}</button></li>`).join('')}
      <li><button type="button" class="profile-card add" data-action="add-profile">${icon('plus')}<strong>${t('profiles.add')}</strong></button></li></ul></main>`;
}

export function renderLock(meta) {
  document.title = `${t('profiles.unlockTitle')} | ForgeFit`;
  $('#app').innerHTML = `<main id="content" class="picker" tabindex="-1"><span class="avatar avatar-lg" aria-hidden="true">${esc(initials(meta.displayName))}</span>
    <h1>${esc(meta.displayName)}</h1><p class="lead">${t('profiles.unlockLead')}</p>
    <form data-form="unlock" data-id="${attr(meta.id)}" class="unlock" novalidate><div class="field"><label for="unlock-pin">${t('profiles.pin')}</label>
      <input id="unlock-pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="8" required autofocus></div>
      <p class="form-error" role="alert"></p><button class="btn btn-primary" type="submit">${icon('lock')}<span>${t('profiles.unlock')}</span></button></form>
    ${button(t('profiles.useAnother'), 'switch-profile', { variant: 'ghost', icon: 'users' })}</main>`;
  $('#unlock-pin').focus();
}

async function create(data) {
  const p = readProfile(data);
  const meta = await createProfile({ ...p, prefs: { bodyModel: p.sex || 'male' } });
  const repo = await openRepo(meta.id);
  if (p.weightKg) await repo.weights.upsert({ date: todayLocal(), weightKg: p.weightKg });
  navigator.storage?.persist?.().catch(() => {});
  return meta;
}

let failures = 0;
export const actions = {
  'pick-profile': async el => {
    const meta = await getProfileMeta(el.dataset.id);
    if (meta?.pin) renderLock(meta); else await openProfile(el.dataset.id);
  },
  'add-profile': () => openModal({ title: t('profiles.addTitle'), wide: true, body: createForm() }),
};

export const submits = {
  async 'create-profile'(_form, data) {
    const meta = await create(data);
    closeModal();
    location.hash = 'overview';
    await openProfile(meta.id);
    toast(t('profiles.created'));
  },
  async unlock(form, data) {
    const meta = await getProfileMeta(form.dataset.id);
    // Slows repeated guessing on a shared device; the Argon2id cost already adds ~100 ms per try.
    if (failures >= 5) await new Promise(r => setTimeout(r, Math.min(30000, 1000 * 2 ** (failures - 5))));
    if (!(await verifyPin(data.pin, meta.pin))) { failures++; form.querySelector('input').value = ''; throw new UserError(t('profiles.wrongPin')); }
    failures = 0;
    await openProfile(meta.id);
  },
};

export const inputs = {
  async 'welcome-import'(el) {
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    let meta;
    try {
      const data = JSON.parse(await file.text());
      const kind = detectBackup(data);
      if (kind === 'unknown') throw new UserError(t('settings.importFailed', { reason: 'ForgeFit?' }));
      const name = (kind === 'v1' ? data.user?.displayName : data.profile?.displayName) || 'ForgeFit';
      meta = await createProfile({ displayName: name });
      const result = await importBackup(await openRepo(meta.id), data, { mode: 'merge' });
      await openProfile(meta.id);
      toast(t('settings.importDone', result));
    } catch (error) {
      if (meta) await deleteProfile(meta.id);
      toast(error instanceof SyntaxError ? t('settings.importFailed', { reason: 'not valid JSON' }) : error.message, { error: true });
    }
  },
};
