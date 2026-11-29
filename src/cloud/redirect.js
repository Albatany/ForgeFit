// Email links (magic link, sign-up confirmation, password reset) come back as
// "<app>/#access_token=...&refresh_token=...&type=magiclink". The app router also uses the hash,
// so this runs before the router: it lifts the tokens into session storage and cleans the URL.
const KEY = 'ff-auth-handoff';
const PENDING = 'ff-auth-pending';

export function parseAuthFragment(hash) {
  const params = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  if (params.get('access_token') && params.get('refresh_token')) {
    return { access_token: params.get('access_token'), refresh_token: params.get('refresh_token'), type: params.get('type') || 'magiclink' };
  }
  if (params.get('error_description') || params.get('error')) {
    return { error: params.get('error_description') || params.get('error'), code: params.get('error_code') || null };
  }
  return null;
}

export function captureAuthRedirect(loc = location, store = sessionStorage) {
  const found = parseAuthFragment(loc.hash);
  if (!found) return null;
  try { store.setItem(KEY, JSON.stringify(found)); } catch { /* private mode: the link just has to be opened again */ }
  history.replaceState(null, '', loc.pathname + loc.search);
  return found;
}

export function takeHandoff(store = sessionStorage) {
  try {
    const raw = store.getItem(KEY);
    store.removeItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

// The profile that asked for the email link, so the link signs in to the same local profile.
export const rememberPending = profileId => { try { localStorage.setItem(PENDING, profileId); } catch { /* ignore */ } };
export const pendingProfile = () => { try { return localStorage.getItem(PENDING); } catch { return null; } };
export const clearPending = () => { try { localStorage.removeItem(PENDING); } catch { /* ignore */ } };
export const redirectUrl = () => `${location.origin}${location.pathname}`;
