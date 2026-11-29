// Payment calls. Every provider sits behind the same three server calls (checkout, provider, webhook), so a real
// gateway or store replaces the sandbox ones without the screens changing. Prices are always decided server-side.
import { t } from '../i18n/index.js';
import { state } from '../app/state.js';
import { UserError } from '../app/errors.js';
import { isCapacitor } from '../app/platform.js';
import { cloudClient } from './client.js';
import { friendly } from './session.js';

// Android and iOS must sell digital plans through the store's own billing (Google Play payments policy,
// App Store Review Guideline 3.1.1); the web build uses a payment gateway.
export const PROVIDERS = {
  'mock-gateway': { methods: ['qris', 'card'], sandbox: true, platforms: ['web', 'desktop'] },
  'mock-store': { methods: ['store'], sandbox: true, platforms: ['android', 'ios'] },
};
export const methodsHere = () => (isCapacitor() ? PROVIDERS['mock-store'].methods : PROVIDERS['mock-gateway'].methods);

async function invoke(name, body) {
  const c = await cloudClient(state.profileId);
  const { data, error } = await c.functions.invoke(name, { body });
  if (error) {
    const code = await error.context?.json?.().then(j => j?.error, () => null).catch(() => null);
    const key = `checkout.errors.${code}`;
    throw code && t(key) !== key ? new UserError(t(key)) : friendly(error);
  }
  return data;
}

export const createCheckout = (productId, currency, method) => invoke('checkout', { action: 'create', productId, currency, method });
export const cancelRenewal = () => invoke('checkout', { action: 'cancel' });
// Sandbox only: these stand in for what a real provider does on its own.
export const simulatePayment = (paymentId, outcome) => invoke('mock-provider', { action: 'pay', paymentId, outcome });
export const simulateRenewal = () => invoke('mock-provider', { action: 'renew' });

export async function activeSubscription() {
  const c = await cloudClient(state.profileId);
  const { data, error } = await c.from('subscriptions').select('product_id, method, status, auto_renew, current_period_end, canceled_at')
    .eq('user_id', state.meta.cloud.userId).eq('status', 'active').maybeSingle();
  if (error) throw friendly(error);
  return data;
}

export async function recentPayments(limit = 8) {
  const c = await cloudClient(state.profileId);
  const { data, error } = await c.from('payments').select('product_id, method, amount, currency, status, created_at, paid_at')
    .eq('user_id', state.meta.cloud.userId).order('created_at', { ascending: false }).limit(limit);
  if (error) throw friendly(error);
  return data || [];
}
