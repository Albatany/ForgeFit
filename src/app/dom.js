import { t } from '../i18n/index.js';
import { icon } from '../ui/html.js';

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

let toastTimer;
export function toast(message, { error = false } = {}) {
  const el = $('#toast');
  clearTimeout(toastTimer);
  el.textContent = message;
  el.className = `show${error ? ' error' : ''}`;
  toastTimer = setTimeout(() => { el.className = ''; }, 5000);
}

let lastFocus = null;
export function openModal({ title, subtitle = '', body, wide = false }) {
  const dialog = $('#modal');
  if (!dialog.open) lastFocus = document.activeElement;
  dialog.className = wide ? 'wide' : '';
  dialog.innerHTML = `<div class="modal-head"><div><h2 id="modal-title">${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div>
    <button type="button" class="icon-btn" data-action="close-modal" aria-label="${t('common.closeDialog')}">${icon('close')}</button></div>
    <div class="modal-body">${body}</div>`;
  if (!dialog.open) dialog.showModal();
  const first = dialog.querySelector('[autofocus], input:not([type=hidden]), select, textarea, .modal-body button');
  first?.focus();
}
export function closeModal() {
  const dialog = $('#modal');
  if (dialog.open) dialog.close();
}
export function initModal() {
  $('#modal').addEventListener('close', () => { if (lastFocus?.isConnected) lastFocus.focus(); lastFocus = null; });
}

// A confirmation step for anything destructive. onConfirm runs only after an explicit click.
let pendingConfirm = null;
export function confirmDialog({ title, text, confirmLabel, danger = true, onConfirm, extra = '' }) {
  pendingConfirm = onConfirm;
  openModal({ title, body: `<p class="modal-text">${text}</p>${extra}<p class="form-error" role="alert"></p>
    <div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="close-modal">${t('common.cancel')}</button>
    <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm-run">${confirmLabel}</button></div>` });
}
export async function runConfirm(button) {
  const fn = pendingConfirm;
  if (!fn) return closeModal();
  button.disabled = true;
  try { await fn(); pendingConfirm = null; } finally { button.disabled = false; }
}
