import { t, plural, getLocale } from '../i18n/index.js';
import { esc, attr, icon, button, dateLabel } from '../ui/html.js';
import { state, caps } from '../app/state.js';
import { UserError } from '../app/errors.js';
import { renderRoute } from '../app/app.js';
import { toast, openModal, closeModal, confirmDialog } from '../app/dom.js';
import { PLANS, priceOf } from '../domain/entitlements.js';
import { cloudConfig, cloudEnabled } from '../cloud/config.js';
import { linked, refreshEntitlement } from '../cloud/session.js';
import * as pay from '../cloud/payments.js';

const ORDER = ['free', 'plus', 'pro'];
const none = () => `<span aria-hidden="true">–</span><span class="sr-only">${t('plans.notIncluded')}</span>`;

export function money(amount, currency) {
  const whole = currency === 'IDR' || Number.isInteger(amount);
  return new Intl.NumberFormat(getLocale() === 'id' ? 'id-ID' : 'en-US', {
    style: 'currency', currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2,
  }).format(currency === 'IDR' ? Math.round(amount) : amount);
}

const currency = () => state.ui.currency || state.profile?.prefs?.currency || (getLocale() === 'id' ? 'IDR' : 'USD');
const billing = () => state.ui.billing || 'month';

// What each plan gives, in words, straight from config/plans.json.
function rows(current) {
  const c = PLANS.plans;
  const cell = {
    sim2d: v => t(`plans.cell.sim.${v}`),
    nutrition: v => t(`plans.cell.nutrition.${v}`),
    personalAchievements: v => t(`plans.cell.ach.${v}`),
    leaderboardBoards: v => (v === 'all' ? t('plans.cell.boardsAll') : plural('plans.cell.boards', v.length)),
    analyticsDays: v => (v ? t('plans.cell.days', { days: v }) : t('plans.cell.fullHistory')),
    backupVersions: v => (v ? plural('plans.cell.versions', v) : none()),
    badge: v => (v ? t(`plans.cell.badge.${v}`) : none()),
  };
  return Object.keys(cell).map(key => `<tr><th scope="row">${t(`plans.row.${key}`)}</th>${ORDER.map(p => `<td${p === current ? ' class="is-current"' : ''}>${cell[key](c[p][key])}</td>`).join('')}</tr>`).join('');
}

function head(current) {
  const cur = currency();
  const col = plan => {
    const product = plan === 'free' ? null : `${plan}-${billing() === 'year' ? 'yearly' : 'monthly'}`;
    const price = product ? priceOf(product, cur) : 0;
    const per = plan === 'free' ? t('plans.forever') : billing() === 'year' ? t('plans.perYear') : t('plans.perMonth');
    const monthly = product && billing() === 'year' ? `<span class="plan-note">${t('plans.yearNote', { price: money(price / 12, cur) })}</span>` : '';
    return `<th scope="col" class="plan-col${plan === current ? ' is-current' : ''}"><span class="plan-name">${t(`plans.name.${plan}`)}</span>
      <span class="plan-price num">${money(price, cur)}</span><span class="plan-per">${per}</span>${monthly}</th>`;
  };
  return `<thead><tr><td class="plan-corner"></td>${ORDER.map(col).join('')}</tr></thead>`;
}

function footRow(current) {
  const next = ORDER[ORDER.indexOf(current) + 1];
  const cta = plan => {
    if (plan === current) return `<span class="badge badge-success">${icon('check')} ${t('plans.yourPlan')}</span>`;
    if (plan === 'free' || (current === 'pro' && plan === 'plus')) return '';
    const product = `${plan}-${billing() === 'year' ? 'yearly' : 'monthly'}`;
    if (!cloudEnabled()) return '';
    if (!linked()) return `<a class="btn btn-secondary btn-sm" href="#account">${t('plans.signInToBuy')}</a>`;
    return button(t('plans.choose', { plan: t(`plans.name.${plan}`) }), 'checkout', { variant: plan === next ? 'primary' : 'secondary', size: 'sm', attrs: `data-product="${attr(product)}"` });
  };
  return `<tfoot><tr><td></td>${ORDER.map(p => `<td${p === current ? ' class="is-current"' : ''}>${cta(p)}</td>`).join('')}</tr></tfoot>`;
}

function status(current) {
  const e = state.entitlement;
  if (!cloudEnabled()) return `<p class="panel-text">${t('plans.cloudOff')}</p>`;
  if (!linked()) return `<p class="panel-text">${t('plans.statusSignedOut')}</p><div class="actions"><a class="btn btn-primary" href="#account">${icon('user')}<span>${t('plans.signIn')}</span></a></div>`;
  const until = e?.periodEnd ? dateLabel(e.periodEnd.slice(0, 10)) : null;
  const line = current === 'free' ? t('plans.statusFree') : e?.lifetime ? t('plans.statusLifetime') : t('plans.statusUntil', { plan: t(`plans.name.${current}`), date: until });
  const checked = e ? `<p class="meta">${t('plans.offlineUntil', { date: dateLabel(new Date(e.expiresAt).toISOString().slice(0, 10)) })}</p>` : '';
  return `<p class="panel-text">${esc(line)}</p>${checked}
    ${current !== 'free' && !e?.lifetime ? `<div class="actions">${e && !e.renews ? button(t('plans.payAgain'), 'checkout', { variant: 'primary', size: 'sm', attrs: `data-product="${attr(`${current}-${billing() === 'year' ? 'yearly' : 'monthly'}`)}"` }) : ''}
      ${button(t('plans.manage'), 'manage-plan', { icon: 'settings', size: 'sm' })}</div>` : ''}`;
}

export function render() {
  const current = caps().plan;
  const cur = currency();
  const seg = (name, value, label, on) => `<button type="button" data-action="${name}" data-value="${value}" aria-pressed="${on}">${label}</button>`;
  const lifetime = priceOf('pro-lifetime', cur);
  const ownsLifetime = Boolean(state.entitlement?.lifetime);
  return `<header class="page-head"><div><h1>${t('plans.title')}</h1><p class="lead">${t('plans.lead')}</p></div></header>
    ${cloudConfig.payments === 'sandbox' ? `<p class="banner banner-info sandbox-note" role="note">${icon('shield')}<span><strong>${t('plans.sandboxTitle')}</strong> ${t('plans.sandboxText')}</span></p>` : ''}
    <section class="panel plan-status" aria-labelledby="pl-status"><div class="panel-head"><div><h2 id="pl-status">${t('plans.statusTitle')}</h2></div><span class="badge${current === 'free' ? '' : ' badge-heat'}">${t(`plans.name.${current}`)}</span></div>${status(current)}</section>
    <div class="plan-controls">
      <div class="segmented" role="group" aria-label="${attr(t('plans.billingAria'))}">${seg('plan-billing', 'month', t('plans.monthly'), billing() === 'month')}${seg('plan-billing', 'year', t('plans.yearly'), billing() === 'year')}</div>
      <div class="segmented" role="group" aria-label="${attr(t('plans.currencyAria'))}">${seg('plan-currency', 'IDR', 'IDR', cur === 'IDR')}${seg('plan-currency', 'USD', 'USD', cur === 'USD')}</div>
    </div>
    <div class="table-wrap"><table class="plan-table"><caption class="sr-only">${t('plans.compare')}</caption>${head(current)}<tbody>${rows(current)}</tbody>${footRow(current)}</table></div>
    <section class="panel plan-lifetime" aria-labelledby="pl-life"><div class="panel-head"><div><h2 id="pl-life">${t('plans.lifetimeTitle')}</h2><p class="panel-sub">${t('plans.lifetimeText')}</p></div>
      <p class="plan-price num">${money(lifetime, cur)}</p></div>
      ${ownsLifetime ? `<span class="badge badge-success">${icon('check')} ${t('plans.yourPlan')}</span>`
        : cloudEnabled() && linked() ? button(t('plans.buyLifetime'), 'checkout', { size: 'sm', attrs: 'data-product="pro-lifetime"' }) : ''}</section>
    <section class="panel" aria-labelledby="pl-free"><div class="panel-head"><div><h2 id="pl-free">${t('plans.alwaysTitle')}</h2><p class="panel-sub">${t('plans.alwaysLead')}</p></div></div>
      <ul class="bullets cols-2">${PLANS.alwaysFree.map(k => `<li>${t(`plans.always.${k}`)}</li>`).join('')}</ul></section>
    <p class="footnote">${t('plans.footnote', { days: PLANS.offlineGraceDays })}</p>`;
}

const productLabel = id => {
  const p = PLANS.products.find(x => x.id === id);
  return p ? t('checkout.productLabel', { plan: t(`plans.name.${p.plan}`), period: t(`checkout.interval.${p.interval}`) }) : id;
};
const minor = (amount, currency) => money(currency === 'USD' ? amount / 100 : amount, currency);
const day = iso => (iso ? dateLabel(String(iso).slice(0, 10)) : '');
let pending = null;

function openCheckout(productId) {
  const p = PLANS.products.find(x => x.id === productId);
  if (!p) return;
  const cur = currency();
  const methods = pay.methodsHere();
  const switching = caps().plan !== 'free' && caps().plan !== p.plan;
  openModal({ title: t('checkout.title'), subtitle: t('checkout.subtitle'), body: `<form data-form="checkout" novalidate>
    <input type="hidden" name="product" value="${attr(productId)}">
    <dl class="kv"><div><dt>${t('checkout.item')}</dt><dd>${esc(productLabel(productId))}</dd></div>
      <div><dt>${t('checkout.price')}</dt><dd class="num">${money(priceOf(productId, cur), cur)}</dd></div></dl>
    ${switching ? `<p class="help">${t('checkout.switchNote')}</p>` : ''}
    ${p.interval === 'lifetime' ? `<p class="help">${t('checkout.lifetimeNote')}</p>` : ''}
    <fieldset class="choices"><legend>${t('checkout.method')}</legend>
      ${methods.map((m, i) => `<label class="choice"><input type="radio" name="method" value="${m}"${i === 0 ? ' checked' : ''}>
        <span><strong>${t(`checkout.methods.${m}`)}</strong><small>${t(`checkout.methodHelp.${m}`)}</small></span></label>`).join('')}
    </fieldset>
    <p class="form-error" role="alert"></p>
    <div class="modal-actions"><button type="button" class="btn btn-ghost" data-action="close-modal">${t('common.cancel')}</button>
      <button type="submit" class="btn btn-primary">${t('checkout.continue')}</button></div></form>` });
}

function paymentSheet(co) {
  pending = co;
  const minutes = Math.max(1, Math.round((Date.parse(co.expiresAt) - Date.now()) / 60000));
  const how = co.method === 'qris'
    ? `<div class="qris-mock" aria-hidden="true"><span>${t('checkout.qrisMock')}</span></div><p class="help">${t('checkout.qrisHelp', { minutes })}</p>`
    : `<p class="modal-text">${t(`checkout.sheet.${co.method}`)}</p>`;
  openModal({ title: t('checkout.payTitle'), subtitle: t('checkout.subtitle'), body: `${how}
    <dl class="kv"><div><dt>${t('checkout.item')}</dt><dd>${esc(productLabel(co.product))}</dd></div>
      <div><dt>${t('checkout.amount')}</dt><dd class="num">${minor(co.amount, co.currency)}</dd></div></dl>
    <p class="form-error" role="alert"></p>
    <div class="modal-actions">${button(t('checkout.simulateFail'), 'sim-pay', { variant: 'ghost', attrs: 'data-outcome="failed"' })}
      ${button(t('checkout.simulatePaid'), 'sim-pay', { variant: 'primary', attrs: 'data-outcome="paid"' })}</div>` });
}

async function finish(result) {
  await refreshEntitlement();
  closeModal();
  renderRoute({ focus: false });
  const key = `checkout.result.${result}`;
  toast(result === 'paid' ? t('checkout.result.paid', { plan: t(`plans.name.${caps().plan}`) }) : t(key) !== key ? t(key) : t('checkout.result.other'), { error: result !== 'paid' });
}

async function openManage() {
  const [sub, history] = await Promise.all([pay.activeSubscription(), pay.recentPayments()]);
  const e = state.entitlement;
  const status = sub
    ? `<dl class="kv"><div><dt>${t('checkout.item')}</dt><dd>${esc(productLabel(sub.product_id))}</dd></div>
        <div><dt>${t('checkout.method')}</dt><dd>${t(`checkout.methods.${sub.method}`)}</dd></div>
        <div><dt>${sub.auto_renew ? t('manage.renewsOn') : t('manage.endsOn')}</dt><dd>${day(sub.current_period_end)}</dd></div>
        ${!sub.auto_renew && e?.graceUntil ? `<div><dt>${t('manage.graceUntil')}</dt><dd>${day(e.graceUntil)}</dd></div>` : ''}</dl>
      <p class="help">${sub.auto_renew ? t('manage.autoHelp') : sub.method === 'qris' ? t('manage.qrisHelp') : t('manage.canceledHelp')}</p>`
    : `<p class="modal-text">${e?.lifetime ? t('plans.statusLifetime') : t('manage.none')}</p>`;
  const rows = history.map(p => `<li><span>${day(p.created_at)}</span><span>${esc(productLabel(p.product_id))}</span>
    <span class="num">${minor(p.amount, p.currency)}</span><span class="badge${p.status === 'paid' ? ' badge-success' : ''}">${t(`manage.status.${p.status}`)}</span></li>`).join('');
  openModal({ title: t('manage.title'), subtitle: t('checkout.subtitle'), body: `${status}
    <h3 class="modal-sub">${t('manage.history')}</h3>${rows ? `<ul class="pay-list">${rows}</ul>` : `<p class="muted">${t('manage.noHistory')}</p>`}
    <p class="form-error" role="alert"></p>
    <div class="modal-actions">${sub?.auto_renew ? `${button(t('manage.simulateRenewal'), 'sim-renew', { variant: 'ghost' })}${button(t('manage.cancel'), 'cancel-renewal', { variant: 'danger-ghost' })}` : ''}
      <button type="button" class="btn btn-secondary" data-action="close-modal">${t('common.close')}</button></div>` });
}

export const submits = {
  checkout: async (form, data) => {
    if (!pay.methodsHere().includes(data.method)) throw new UserError(t('checkout.errors.unknown_method'));
    paymentSheet(await pay.createCheckout(data.product, currency(), data.method));
  },
};

export const actions = {
  'plan-billing': el => { state.ui.billing = el.dataset.value; renderRoute({ focus: false }); },
  'plan-currency': async el => {
    state.ui.currency = el.dataset.value;
    state.profile = await state.repo.profile.update({ prefs: { currency: el.dataset.value } });
    renderRoute({ focus: false });
  },
  checkout: el => openCheckout(el.dataset.product),
  'sim-pay': async el => {
    if (!pending) return closeModal();
    const r = await pay.simulatePayment(pending.paymentId, el.dataset.outcome);
    pending = null;
    await finish(r?.result);
  },
  'manage-plan': () => openManage(),
  'sim-renew': async () => finish((await pay.simulateRenewal())?.result),
  'cancel-renewal': () => confirmDialog({ title: t('manage.cancelTitle'), text: t('manage.cancelText', { date: day(state.entitlement?.periodEnd) }), confirmLabel: t('manage.cancel'),
    onConfirm: async () => { await pay.cancelRenewal(); await refreshEntitlement(); closeModal(); renderRoute({ focus: false }); toast(t('manage.canceled', { date: day(state.entitlement?.periodEnd) })); } }),
};
