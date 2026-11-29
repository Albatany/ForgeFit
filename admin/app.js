// The admin panel. Served only to a signed-in, TOTP-verified admin; every call goes through the `admin`
// Edge Function, which checks that again and writes changes to the audit log.
let ctx;
const state = { tab: 'overview', page: 1, query: '' };
const TABS = ['overview', 'users', 'review', 'payments', 'audit', 'blocklist'];

const fmtDate = iso => (iso ? new Date(iso).toLocaleString() : '–');
const fmtDay = iso => (iso ? new Date(iso).toLocaleDateString() : '–');
const money = (amount, currency) => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: currency === 'IDR' ? 0 : 2 }).format(currency === 'USD' ? amount / 100 : amount);
const btn = (label, action, data = '', kind = '') => `<button type="button" class="btn ${kind}" data-act="${action}" ${data}>${ctx.esc(label)}</button>`;

function shell(body) {
  const { t, esc } = ctx;
  ctx.root.innerHTML = `<header class="bar"><strong>${esc(t('title'))}</strong>
    <nav class="tabs">${TABS.map(x => `<button type="button" data-tab="${x}" aria-pressed="${state.tab === x}">${esc(t(`tabs.${x}`))}</button>`).join('')}</nav>
    ${btn(t('signOut'), 'signout', '', 'ghost')}</header>
    <p class="note">${esc(t('sandbox'))}</p><section class="card" id="view">${body}</section><p class="error" role="alert"></p>`;
}

const views = {
  async overview() {
    const { t, esc } = ctx;
    const o = await ctx.call('overview');
    if (!o) return '';
    const stat = (k, v) => `<div class="stat"><span>${esc(t(`overview.${k}`))}</span><strong>${esc(v)}</strong></div>`;
    return `<div class="stats">${stat('users', o.users)}${stat('newUsers7d', o.newUsers7d)}${stat('optedIn', o.optedIn)}${stat('held', o.held)}
      ${stat('paid30d', o.payments30d?.paid ?? 0)}${stat('failed30d', o.payments30d?.failed ?? 0)}${stat('backups', `${Math.round((o.backupsBytes || 0) / 1024)} KB`)}</div>
      <h2>${esc(t('overview.plans'))}</h2><ul class="plain">${Object.entries(o.plans || {}).map(([k, v]) => `<li>${esc(k)}: ${esc(v)}</li>`).join('')}</ul>`;
  },
  async users() {
    const { t, esc } = ctx;
    const rows = (await ctx.call('users', { query: state.query, page: state.page })) || [];
    return `<form class="row" data-form="search"><input name="q" value="${esc(state.query)}" placeholder="${esc(t('users.search'))}" aria-label="${esc(t('users.search'))}">${'<button class="btn">' + esc(t('users.searchButton')) + '</button>'}</form>
      ${rows.length ? `<table><thead><tr><th>${esc(t('users.email'))}</th><th>${esc(t('users.nickname'))}</th><th>${esc(t('users.plan'))}</th><th>${esc(t('users.until'))}</th><th>${esc(t('users.lastSeen'))}</th><th></th></tr></thead><tbody>
      ${rows.map(u => `<tr><td>${esc(u.email)}${u.is_admin ? ` <span class="tag">${esc(t('users.admin'))}</span>` : ''}</td><td>${esc(u.nickname || '–')}</td><td>${esc(u.effective_plan)}${u.lifetime ? ` (${esc(t('users.lifetime'))})` : ''}</td>
        <td>${fmtDay(u.current_period_end)}</td><td>${fmtDate(u.last_sign_in_at)}</td>
        <td class="acts">${btn(t('users.setPlan'), 'plan', `data-id="${esc(u.id)}" data-email="${esc(u.email)}"`)}${u.nickname ? btn(t('users.resetNickname'), 'nick', `data-id="${esc(u.id)}"`, 'ghost') : ''}</td></tr>`).join('')}
      </tbody></table>${rows.length === 50 ? btn(t('more'), 'more') : ''}` : `<p class="muted">${esc(t('users.none'))}</p>`}
      <div id="plan-form"></div>`;
  },
  async review() {
    const { t, esc } = ctx;
    const rows = (await ctx.call('held', { page: state.page })) || [];
    if (!rows.length) return `<p class="muted">${esc(t('review.none'))}</p>`;
    return `<table><thead><tr><th>${esc(t('users.nickname'))}</th><th>${esc(t('review.day'))}</th><th>${esc(t('review.values'))}</th><th>${esc(t('review.reason'))}</th><th></th></tr></thead><tbody>
      ${rows.map(r => `<tr><td>${esc(r.nickname || '–')}</td><td>${esc(r.day)}</td><td>${esc(t('review.valueLine', { kg: r.strength_volume_kg, sets: r.strength_sets, min: r.duration_min, cardio: r.cardio_min }))}</td>
        <td>${esc(t(`review.reasons.${r.hold_reason}`))}</td><td class="acts">${btn(t('review.approve'), 'approve', `data-id="${esc(r.id)}"`, 'primary')}${btn(t('review.remove'), 'remove', `data-id="${esc(r.id)}"`, 'danger')}</td></tr>`).join('')}
      </tbody></table>`;
  },
  async payments() {
    const { t, esc } = ctx;
    const rows = (await ctx.call('payments', { page: state.page })) || [];
    if (!rows.length) return `<p class="muted">${esc(t('payments.none'))}</p>`;
    return `<table><tbody>${rows.map(p => `<tr><td>${fmtDate(p.created_at)}</td><td>${esc(p.email || '–')}</td><td>${esc(p.product_id)}</td><td>${esc(p.method)}</td>
      <td>${esc(money(p.amount, p.currency))}</td><td><span class="tag">${esc(p.status)}${p.sandbox ? ` (${esc(t('payments.sandboxTag'))})` : ''}</span></td>
      <td class="acts">${p.status === 'paid' ? btn(t('payments.refund'), 'refund', `data-id="${esc(p.id)}"`, 'danger') : ''}</td></tr>`).join('')}</tbody></table>
      ${rows.length === 50 ? btn(t('more'), 'more') : ''}`;
  },
  async audit() {
    const { t, esc } = ctx;
    const rows = (await ctx.call('audit', { page: state.page })) || [];
    if (!rows.length) return `<p class="muted">${esc(t('audit.none'))}</p>`;
    return `<table><thead><tr><th>${esc(t('audit.when'))}</th><th>${esc(t('audit.who'))}</th><th>${esc(t('audit.action'))}</th><th>${esc(t('audit.target'))}</th></tr></thead><tbody>
      ${rows.map(a => `<tr><td>${fmtDate(a.at)}</td><td>${esc(a.actor_email || a.actor_kind)}</td><td><code>${esc(a.action)}</code></td><td>${esc(a.target_email || '–')}</td></tr>`).join('')}</tbody></table>
      ${rows.length === 50 ? btn(t('more'), 'more') : ''}`;
  },
  async blocklist() {
    const { t, esc } = ctx;
    const terms = (await ctx.call('blocklist', { term: '' })) || [];
    return `<p class="muted">${esc(t('blocklist.text'))}</p>
      <form class="row" data-form="block"><input name="term" maxlength="24" minlength="3" required aria-label="${esc(t('blocklist.term'))}" placeholder="${esc(t('blocklist.term'))}"><button class="btn primary">${esc(t('blocklist.add'))}</button></form>
      <ul class="plain">${terms.map(x => `<li><code>${esc(x)}</code> ${btn(t('blocklist.remove'), 'unblock', `data-term="${esc(x)}"`, 'ghost')}</li>`).join('')}</ul>`;
  },
};

async function show() {
  shell(`<p class="muted">${ctx.esc(ctx.t('loading'))}</p>`);
  try { document.getElementById('view').innerHTML = await views[state.tab](); }
  catch (e) { ctx.root.querySelector('.error').textContent = e.message; }
}

function planForm(id, email) {
  const { t, esc } = ctx;
  document.getElementById('plan-form').innerHTML = `<form class="card stack" data-form="plan" data-id="${esc(id)}"><h2>${esc(t('setPlan.title', { email }))}</h2>
    <label>${esc(t('setPlan.plan'))}<select name="plan"><option>free</option><option>plus</option><option>pro</option></select></label>
    <label>${esc(t('setPlan.days'))}<input name="days" type="number" min="1" max="3660" value="30"></label>
    <label class="check"><input name="lifetime" type="checkbox"> ${esc(t('setPlan.lifetime'))}</label>
    <label>${esc(t('setPlan.reason'))}<input name="reason" required minlength="3" maxlength="300"></label>
    <button class="btn primary">${esc(t('setPlan.save'))}</button></form>`;
}

async function act(el) {
  const { t } = ctx;
  const id = el.dataset.id;
  switch (el.dataset.act) {
    case 'signout': return ctx.signOut();
    case 'more': state.page += 1; return show();
    case 'plan': return planForm(id, el.dataset.email);
    case 'nick': {
      if (!window.confirm(t('confirmReset'))) return null;
      const reason = window.prompt(t('reasonPrompt')) || '';
      await ctx.call('resetNickname', { userId: id, reason });
      return show();
    }
    case 'approve': await ctx.call('review', { id, decision: 'ok' }); return show();
    case 'remove': if (window.confirm(t('review.confirmRemove'))) { await ctx.call('review', { id, decision: 'removed' }); return show(); } return null;
    case 'refund': {
      if (!window.confirm(t('payments.confirmRefund'))) return null;
      const r = await ctx.call('refund', { paymentId: id });
      window.alert(t('payments.refunded', { result: r?.result }));
      return show();
    }
    case 'unblock': await ctx.call('blocklist', { term: el.dataset.term, add: false }); return show();
    default: return null;
  }
}

export function start(context) {
  ctx = context;
  ctx.root.addEventListener('click', async e => {
    const tab = e.target.closest('[data-tab]');
    if (tab) { state.tab = tab.dataset.tab; state.page = 1; return show(); }
    const el = e.target.closest('[data-act]');
    if (!el) return null;
    el.disabled = true;
    try { return await act(el); } catch (err) { ctx.root.querySelector('.error').textContent = err.message; return null; } finally { el.disabled = false; }
  });
  ctx.root.addEventListener('submit', async e => {
    const form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    try {
      if (form.dataset.form === 'search') { state.query = form.q.value.trim(); state.page = 1; await show(); }
      if (form.dataset.form === 'block') { await ctx.call('blocklist', { term: form.term.value, add: true }); await show(); }
      if (form.dataset.form === 'plan') {
        await ctx.call('setPlan', { userId: form.dataset.id, plan: form.plan.value, days: Number(form.days.value), lifetime: form.lifetime.checked, reason: form.reason.value });
        await show();
      }
    } catch (err) { ctx.root.querySelector('.error').textContent = err.message; }
  });
  show();
}
