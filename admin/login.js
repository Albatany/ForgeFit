// Admin sign-in: password (through admin-login, which has a lockout), then a TOTP code.
// The panel itself (app.js) is only served to a signed-in admin, so it is fetched after both steps.
// All URLs are relative to this page, so nothing here names the admin path.
import { createClient } from '@supabase/supabase-js';
import tokens from '../src/styles/tokens.css?inline';
import styles from './admin.css?inline';
import { t, esc, lang } from './i18n.js';

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const IDLE_MS = 15 * 60 * 1000;
const sb = createClient(URL_, KEY, { auth: { storage: sessionStorage, storageKey: 'ff-admin', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
const root = document.getElementById('admin');
document.documentElement.lang = lang;
document.title = t('title');
document.head.insertAdjacentHTML('beforeend', `<style>${tokens}\n${styles}</style>`);

const card = (title, text, body) => `<section class="card auth"><h1>${esc(title)}</h1>${text ? `<p class="muted">${esc(text)}</p>` : ''}${body}<p class="error" role="alert"></p></section>`;
const fail = message => { const el = root.querySelector('.error'); if (el) el.textContent = message; };
const codeForm = label => `<form class="stack" data-step="code"><label>${esc(t('code'))}<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required autofocus></label><button class="btn primary">${esc(label)}</button></form>`;

function passwordStep() {
  root.innerHTML = card(t('title'), '', `<form class="stack" data-step="password">
    <label>${esc(t('email'))}<input name="email" type="email" autocomplete="username" required autofocus></label>
    <label>${esc(t('password'))}<input name="password" type="password" autocomplete="current-password" required></label>
    <button class="btn primary">${esc(t('signIn'))}</button></form>`);
}

async function signIn(form) {
  const res = await fetch(`${URL_}/functions/v1/admin-login`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: form.email.value, password: form.password.value }) });
  const body = await res.json().catch(() => ({}));
  if (res.status === 429) return fail(t('locked', { minutes: Math.ceil((body.retryAfter || 900) / 60) }));
  if (!res.ok) return fail(t('invalid'));
  const { error } = await sb.auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
  if (error) return fail(t('error'));
  return mfaStep();
}

let factorId = null;
async function mfaStep() {
  const { data, error } = await sb.auth.mfa.listFactors();
  if (error) return fail(t('error'));
  for (const f of (data.all || []).filter(x => x.factor_type === 'totp' && x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: f.id });
  const verified = (data.totp || [])[0];
  if (verified) { factorId = verified.id; root.innerHTML = card(t('mfaTitle'), t('mfaText'), codeForm(t('verify'))); return; }
  const { data: enrolled, error: enrollError } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: `ForgeFit admin ${new Date().toISOString().slice(0, 10)}` });
  if (enrollError) return fail(t('error'));
  factorId = enrolled.id;
  const qr = `data:image/svg+xml;utf8,${encodeURIComponent(enrolled.totp.qr_code)}`;
  root.innerHTML = card(t('mfaSetupTitle'), t('mfaSetupText'), `<img class="qr" src="${qr}" alt="" width="180" height="180">
    <p class="muted">${esc(t('mfaSecret'))} <code>${esc(enrolled.totp.secret)}</code></p>${codeForm(t('verify'))}`);
}

async function verifyCode(form) {
  const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: form.code.value.trim() });
  if (error) return fail(t('badCode'));
  return openPanel();
}

// Called by the panel when a code is older than 30 minutes. Resolves once the user has entered a new one.
function reverify() {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'card';
    dialog.innerHTML = `<h2>${esc(t('reverifyTitle'))}</h2><p class="muted">${esc(t('reverifyText'))}</p>${codeForm(t('verify'))}<p class="error" role="alert"></p>`;
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('form').addEventListener('submit', async event => {
      event.preventDefault();
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code: event.target.code.value.trim() });
      if (error) { dialog.querySelector('.error').textContent = t('badCode'); return; }
      dialog.close(); dialog.remove(); resolve();
    });
  });
}

async function call(action, body = {}) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const { data, error } = await sb.functions.invoke('admin', { body: { action, ...body } });
    if (!error) return data;
    const status = error.context?.status;
    const payload = await error.context?.json?.().catch(() => null);
    if (status === 401 && payload?.error === 'mfa_required' && attempt === 0) { await reverify(); continue; }
    if (status === 404) { await signOut(); return null; }
    throw new Error(payload?.error ? t(`errors.${payload.error}`) : t('error'));
  }
  return null;
}

async function signOut(message) {
  await sb.auth.signOut({ scope: 'local' }).catch(() => null);
  passwordStep();
  if (message) fail(message);
}

async function openPanel() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return passwordStep();
  const res = await fetch('./app.js', { headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
  if (!res.ok) return signOut(t('invalid'));
  const url = URL.createObjectURL(new Blob([await res.text()], { type: 'text/javascript' }));
  const panel = await import(/* @vite-ignore */ url);
  URL.revokeObjectURL(url);
  panel.start({ root, call, signOut: () => signOut(), t, esc });
}

let idle;
const touch = () => { clearTimeout(idle); idle = setTimeout(() => signOut(t('idle')), IDLE_MS); };
['pointerdown', 'keydown'].forEach(e => document.addEventListener(e, touch, { passive: true }));
touch();

root.addEventListener('submit', async event => {
  const form = event.target.closest('form[data-step]');
  if (!form) return;
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  try { await (form.dataset.step === 'password' ? signIn(form) : verifyCode(form)); }
  catch { fail(t('error')); }
  finally { if (button.isConnected) button.disabled = false; }
});

const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
if (aal?.currentLevel === 'aal2') openPanel(); else if (aal?.currentLevel === 'aal1') mfaStep(); else passwordStep();
