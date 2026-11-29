import { t, plural } from '../i18n/index.js';
import { esc, attr, icon, button, dateLabel } from '../ui/html.js';
import { state, caps, reload } from '../app/state.js';
import { renderRoute, navigate, UserError } from '../app/app.js';
import { $, toast, openModal, closeModal, confirmDialog } from '../app/dom.js';
import { cloudEnabled } from '../cloud/config.js';
import { pendingProfile } from '../cloud/redirect.js';
import * as cloud from '../cloud/session.js';

const MIN_PASSWORD = 8;
const tab = () => state.ui.authTab || 'signin';
const day = iso => dateLabel(String(iso).slice(0, 10));
const kb = bytes => (bytes == null ? '' : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function signedOut() {
  const mode = tab();
  const seg = (value, label) => `<button type="button" data-action="auth-tab" data-value="${value}" aria-pressed="${mode === value}">${label}</button>`;
  const password = mode === 'link' ? '' : `<div class="field"><label for="au-pass">${t('account.password')}</label>
      <input id="au-pass" name="password" type="password" required minlength="${mode === 'signup' ? MIN_PASSWORD : 1}" autocomplete="${mode === 'signup' ? 'new-password' : 'current-password'}"${mode === 'signup' ? ' aria-describedby="au-pass-help"' : ''}>
      ${mode === 'signup' ? `<p class="help" id="au-pass-help">${t('account.passwordHelp', { min: MIN_PASSWORD })}</p>` : ''}</div>`;
  const submit = { signin: t('account.signIn'), signup: t('account.createAccount'), link: t('account.sendLink') }[mode];
  return `<section class="panel auth-panel" aria-labelledby="au-h"><div class="panel-head"><div><h2 id="au-h">${t('account.signedOutTitle')}</h2><p class="panel-sub">${t('account.signedOutLead')}</p></div></div>
    <div class="segmented" role="group" aria-label="${attr(t('account.modeAria'))}">${seg('signin', t('account.signIn'))}${seg('signup', t('account.createAccount'))}${seg('link', t('account.emailLink'))}</div>
    <form data-form="auth" class="auth-form" novalidate><input type="hidden" name="mode" value="${mode}">
      <div class="field"><label for="au-email">${t('account.email')}</label><input id="au-email" name="email" type="email" required autocomplete="email" inputmode="email" maxlength="254"></div>
      ${password}
      ${mode === 'link' ? `<p class="help">${t('account.linkHelp')}</p>` : ''}
      <p class="form-error" role="alert"></p>
      <div class="actions"><button type="submit" class="btn btn-primary">${submit}</button>
        ${mode === 'signin' ? button(t('account.forgot'), 'auth-forgot', { variant: 'ghost' }) : ''}</div>
    </form>
    <p class="footnote">${t('account.privacy')}</p></section>`;
}

function planLine() {
  const e = state.entitlement;
  const plan = caps().plan;
  if (plan === 'free') return t('plans.statusFree');
  if (e?.lifetime) return t('plans.statusLifetime');
  return t('plans.statusUntil', { plan: t(`plans.name.${plan}`), date: e?.periodEnd ? day(e.periodEnd) : '' });
}

function signedIn() {
  const c = state.meta.cloud;
  const backup = caps().cloudBackup
    ? `<div id="cloud-backups" aria-live="polite"><p class="muted">${t('common.loading')}</p></div>
       <div class="actions">${button(t('account.backupNow'), 'cloud-backup', { icon: 'upload', variant: 'primary' })}</div>
       <p class="help">${plural('account.backupHelp', caps().backupVersions)}</p>`
    : `<div class="locked-box"><p><strong>${t('account.backupLockedTitle')}</strong></p><p>${t('account.backupLocked')}</p><a class="btn btn-secondary btn-sm" href="#plans">${icon('arrow')}<span>${t('exercise.seePlans')}</span></a></div>`;
  return `<section class="panel" aria-labelledby="ac-h"><div class="panel-head"><div><h2 id="ac-h">${t('account.signedInTitle')}</h2><p class="panel-sub">${t('account.signedInLead')}</p></div>
      <span class="badge${caps().plan === 'free' ? '' : ' badge-heat'}">${t(`plans.name.${caps().plan}`)}</span></div>
    <dl class="kv"><div><dt>${t('account.email')}</dt><dd>${esc(c.email)}</dd></div>
      <div><dt>${t('account.plan')}</dt><dd>${esc(planLine())}</dd></div>
      <div><dt>${t('account.linkedSince')}</dt><dd>${day(c.linkedAt)}</dd></div></dl>
    <div class="actions">${button(t('account.refreshPlan'), 'refresh-plan', { icon: 'bolt', size: 'sm' })}<a class="btn btn-secondary btn-sm" href="#plans">${t('nav.plans')}</a>
      ${button(t('account.changePassword'), 'auth-change-password', { size: 'sm', variant: 'ghost' })}${button(t('account.signOut'), 'auth-sign-out', { icon: 'logout', size: 'sm', variant: 'ghost' })}</div></section>
    <section class="panel" aria-labelledby="ab-h"><div class="panel-head"><div><h2 id="ab-h">${t('account.backupTitle')}</h2><p class="panel-sub">${t('account.backupLead')}</p></div></div>${backup}</section>
    <section class="panel" aria-labelledby="ad-h"><div class="panel-head"><div><h2 id="ad-h">${t('account.dataTitle')}</h2><p class="panel-sub">${t('account.dataLead')}</p></div></div>
      <div class="actions">${button(t('account.export'), 'cloud-export', { icon: 'download' })}${button(t('account.delete'), 'cloud-delete', { icon: 'trash', variant: 'danger-ghost' })}</div></section>`;
}

export function render() {
  const head = `<header class="page-head"><div><h1>${t('account.title')}</h1><p class="lead">${t('account.lead')}</p></div></header>`;
  if (!cloudEnabled()) return `${head}<section class="panel"><h2>${t('account.offTitle')}</h2><p class="panel-text">${t('account.offText')}</p></section>`;
  return head + (cloud.linked() ? signedIn() : signedOut());
}

async function showBackups() {
  const slot = $('#cloud-backups');
  if (!slot) return;
  try {
    const list = await cloud.listCloudBackups();
    if (!$('#cloud-backups')) return;
    slot.innerHTML = list.length
      ? `<ul class="backup-list">${list.map(f => `<li><span>${esc(new Date(f.createdAt).toLocaleString())}</span><small>${kb(f.bytes)}</small>
          <span class="row-actions">${button(t('account.restore'), 'cloud-restore', { size: 'sm', attrs: `data-name="${attr(f.name)}"` })}${button(t('common.delete'), 'cloud-backup-delete', { size: 'sm', variant: 'ghost', attrs: `data-name="${attr(f.name)}"` })}</span></li>`).join('')}</ul>`
      : `<p class="muted">${t('account.noBackups')}</p>`;
  } catch (error) {
    slot.innerHTML = `<p class="form-error">${esc(error.message)}</p>`;
  }
}

export function mount() { showBackups(); }

const download = (data, name) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const passwordForm = (form, title) => openModal({ title, body: `<form data-form="${form}" novalidate>
  <div class="field"><label for="np-pass">${t('account.newPassword')}</label><input id="np-pass" name="password" type="password" required minlength="${MIN_PASSWORD}" autocomplete="new-password" aria-describedby="np-help"><p class="help" id="np-help">${t('account.passwordHelp', { min: MIN_PASSWORD })}</p></div>
  <p class="form-error" role="alert"></p><div class="modal-actions"><button type="submit" class="btn btn-primary">${t('account.savePassword')}</button></div></form>` });

// An email link (magic link, confirmation or reset) opened this app. Finish it in the profile that is open.
export async function handleEmailLink(handoff) {
  if (!handoff || !cloudEnabled()) return;
  if (handoff.error) { toast(t('account.linkFailed', { reason: handoff.error }), { error: true }); return; }
  const finish = async () => {
    const user = await cloud.completeEmailLink(handoff);
    closeModal();
    navigate('account');
    renderRoute({ focus: false });
    if (handoff.type === 'recovery') passwordForm('new-password', t('account.newPassword'));
    else toast(t('account.linkedAs', { email: user.email }));
  };
  const asked = pendingProfile();
  if (asked === state.profileId) return finish();
  confirmDialog({ title: t('account.linkHereTitle'), text: t('account.linkHereText', { name: esc(state.meta.displayName) }), confirmLabel: t('account.linkHere'), danger: false, onConfirm: finish });
}

const email = data => {
  const value = String(data.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new UserError(t('account.errors.email_address_invalid'));
  return value;
};

export const submits = {
  auth: async (form, data) => {
    const address = email(data);
    if (data.mode === 'link') { await cloud.sendMagicLink(address); toast(t('account.linkSent', { email: address })); return; }
    if (!data.password) throw new UserError(t('account.passwordMissing'));
    if (data.mode === 'signup') {
      if (data.password.length < MIN_PASSWORD) throw new UserError(t('account.passwordHelp', { min: MIN_PASSWORD }));
      const { needsConfirmation } = await cloud.signUp(address, data.password);
      if (needsConfirmation) { toast(t('account.confirmSent', { email: address })); return; }
    } else {
      await cloud.signIn(address, data.password);
    }
    toast(t('account.linkedAs', { email: address }));
    renderRoute({ focus: false });
  },
  'new-password': async (form, data) => {
    if (String(data.password || '').length < MIN_PASSWORD) throw new UserError(t('account.passwordHelp', { min: MIN_PASSWORD }));
    await cloud.setNewPassword(data.password);
    closeModal();
    toast(t('account.passwordSaved'));
  },
  'forgot-password': async (form, data) => {
    const address = email(data);
    await cloud.sendPasswordReset(address);
    closeModal();
    toast(t('account.resetSent', { email: address }));
  },
};

export const actions = {
  'auth-tab': el => { state.ui.authTab = el.dataset.value; renderRoute({ focus: false }); $('#au-email')?.focus(); },
  'auth-forgot': () => openModal({ title: t('account.forgotTitle'), body: `<form data-form="forgot-password" novalidate><p class="modal-text">${t('account.forgotText')}</p>
    <div class="field"><label for="fp-email">${t('account.email')}</label><input id="fp-email" name="email" type="email" required autocomplete="email" value="${attr($('#au-email')?.value || '')}"></div>
    <p class="form-error" role="alert"></p><div class="modal-actions"><button type="submit" class="btn btn-primary">${t('account.sendReset')}</button></div></form>` }),
  'auth-change-password': () => passwordForm('new-password', t('account.changePassword')),
  'auth-sign-out': () => confirmDialog({ title: t('account.signOutTitle'), text: t('account.signOutText'), confirmLabel: t('account.signOut'), danger: false,
    onConfirm: async () => { await cloud.signOut(); closeModal(); renderRoute({ focus: false }); toast(t('account.signedOut')); } }),
  'refresh-plan': async () => {
    if (navigator.onLine === false) throw new UserError(t('account.errors.offline'));
    await cloud.refreshEntitlement();
    renderRoute({ focus: false });
    toast(t('account.planRefreshed', { plan: t(`plans.name.${caps().plan}`) }));
  },
  'cloud-backup': async el => {
    el.disabled = true;
    try { await cloud.uploadCloudBackup(); toast(t('account.backupDone')); await showBackups(); } finally { el.disabled = false; }
  },
  'cloud-restore': el => confirmDialog({ title: t('account.restoreTitle'), text: t('account.restoreText'), confirmLabel: t('account.restore'), danger: false,
    onConfirm: async () => { const r = await cloud.restoreCloudBackup(el.dataset.name); await reload(); closeModal(); renderRoute({ focus: false }); toast(t('settings.importDone', r)); } }),
  'cloud-backup-delete': el => confirmDialog({ title: t('account.backupDeleteTitle'), text: t('account.backupDeleteText'), confirmLabel: t('common.delete'),
    onConfirm: async () => { await cloud.deleteCloudBackup(el.dataset.name); closeModal(); await showBackups(); } }),
  'cloud-export': async () => { download(await cloud.exportCloudData(), `forgefit-cloud-account-${new Date().toISOString().slice(0, 10)}.json`); toast(t('account.exportDone')); },
  'cloud-delete': () => confirmDialog({ title: t('account.deleteTitle'), text: t('account.deleteText'), confirmLabel: t('account.deleteConfirm'),
    extra: `<div class="field"><label for="del-confirm">${t('account.deleteType')}</label><input id="del-confirm" autocomplete="off" spellcheck="false"></div>`,
    onConfirm: async () => {
      if ($('#del-confirm')?.value.trim() !== 'DELETE') throw new UserError(t('account.deleteType'));
      await cloud.deleteCloudAccount();
      closeModal();
      renderRoute({ focus: false });
      toast(t('account.deleted'));
    } }),
};
