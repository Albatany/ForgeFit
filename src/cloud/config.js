// Build-time cloud settings. All of these are public by design (the publishable key only works under RLS).
// A build without them is a fully working offline app; cloud screens then explain that cloud is off.
const env = import.meta.env || {};

export const cloudConfig = {
  url: env.VITE_SUPABASE_URL || '',
  key: env.VITE_SUPABASE_PUBLISHABLE_KEY || '',
  entitlementKey: env.VITE_ENTITLEMENT_PUBLIC_KEY || '',
  payments: env.VITE_PAYMENTS_MODE || 'sandbox',
};

export const cloudEnabled = () => Boolean(cloudConfig.url && cloudConfig.key);
