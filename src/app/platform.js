// Capacitor and Tauri inject these globals; a plain browser has neither.
export const isCapacitor = () => Boolean(globalThis.Capacitor?.isNativePlatform?.());
export const isTauri = () => Boolean(globalThis.__TAURI_INTERNALS__ || globalThis.__TAURI__);
export const isNative = () => isCapacitor() || isTauri();
export const channel = () => (isCapacitor() ? globalThis.Capacitor.getPlatform() : isTauri() ? 'desktop' : 'web');
