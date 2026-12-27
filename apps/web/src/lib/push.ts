/**
 * Web Push for the site (docs/push-notifications.md). Permission is asked ONLY from the Settings switch (a user
 * gesture), never on page load. Flow: Notification.requestPermission → service worker → pushManager.subscribe with
 * the server's VAPID key → PUT /push/devices. Off = unsubscribe + DELETE /push/devices/{id}.
 */
import { api, ApiError, tokens } from '../api/client';
import { bounded } from './session';

export type PushState = 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on' | 'unavailable';

const DEVICE_KEY = 'yondo.push.device';
const GENERATION_KEY = 'yondo.push.generation';
const SW_URL = '/sw.js';

type PushConfig = { web: { enabled: boolean; vapid_public_key: string | null }; android: { enabled: boolean } };

function storedDevice(): string | null {
  try {
    return localStorage.getItem(DEVICE_KEY);
  } catch {
    return null;
  }
}
function generation(): string | null {
  try { return localStorage.getItem(GENERATION_KEY); } catch { return null; }
}

// A PUT for another account may reuse the same device id. Only the tab which
// registered this generation or just verified it can clean it up offline.
function rememberOwner(value: string | null) {
  try {
    if (value) sessionStorage.setItem(GENERATION_KEY, value);
    else sessionStorage.removeItem(GENERATION_KEY);
  } catch { /* no safe offline cleanup without a tab-local marker */ }
}

function ownsGeneration(value: string | null) {
  try {
    return !!value && value === generation() && value === sessionStorage.getItem(GENERATION_KEY);
  } catch { return false; }
}

function storeDevice(id: string | null) {
  try {
    rememberOwner(null);
    if (id) {
      const stamp = crypto.randomUUID();
      localStorage.setItem(GENERATION_KEY, stamp);
      localStorage.setItem(DEVICE_KEY, id);
      rememberOwner(stamp);
    } else {
      localStorage.removeItem(DEVICE_KEY);
      localStorage.removeItem(GENERATION_KEY);
    }
  } catch {
    /* storage unavailable: the server copy is pruned when the browser drops the subscription */
  }
}

/** iPhone/iPad Safari exposes Web Push only to a site added to the Home Screen (iOS 16.4+). */
export function isIosBrowserTab(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  const ios = /iPhone|iPad|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  if (!ios) return false;
  const standalone = nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
  return !standalone;
}

export function supported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window;
}

async function registration(): Promise<ServiceWorkerRegistration | undefined> {
  return navigator.serviceWorker.getRegistration(SW_URL);
}

/** The state shown in Settings, without asking for anything. */
export async function pushState(): Promise<PushState> {
  if (isIosBrowserTab()) return 'ios-install';
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const id = storedDevice();
  if (Notification.permission !== 'granted' || !id) return 'off';
  const stamp = generation();
  const version = tokens.version();
  try {
    return await bounded(async (signal) => {
      const sub = await (await registration())?.pushManager.getSubscription();
      if (!sub || signal.aborted) return 'off';
      // Browser storage is shared across tabs. The signed-in account might not own
      // this subscription any more, or the provider may have disabled it.
      await api.get(`/push/devices/${encodeURIComponent(id)}`, { signal });
      if (signal.aborted || version !== tokens.version() || storedDevice() !== id || generation() !== stamp) return 'off';
      if (stamp) rememberOwner(stamp);
      else storeDevice(id); // pre-marker registration, verified by the server
      return 'on';
    }, 5000);
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) return 'unavailable';
    if (version === tokens.version() && generation() === stamp) rememberOwner(null);
    return 'off';
  }
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const b64 = base64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

/** Turn push on. MUST be called from a click handler: the browser only shows its prompt after a gesture. */
export async function enablePush(): Promise<PushState> {
  if (isIosBrowserTab()) return 'ios-install';
  if (!supported()) return 'unsupported';
  const version = tokens.version();
  const permission = await Notification.requestPermission();
  if (permission === 'denied') return 'denied';
  if (permission !== 'granted') return 'off';
  if (version !== tokens.version()) return 'off';
  const config = await bounded((signal) => api.get<PushConfig>('/push/config', { signal }), 8000);
  if (!config.web.enabled || !config.web.vapid_public_key) return 'unavailable';
  const reg = await bounded(async () => {
    await navigator.serviceWorker.register(SW_URL);
    return navigator.serviceWorker.ready;
  }, 10000);
  const previous = await bounded(() => reg.pushManager.getSubscription(), 5000);
  if (version !== tokens.version()) return 'off';
  const applicationServerKey = keyBytes(config.web.vapid_public_key);
  const sub = previous ?? await bounded(() => reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey }), 20000);
  try {
    if (version !== tokens.version()) throw new ApiError(401, 'invalid_access_token');
    const json = sub.toJSON();
    const device = await bounded((signal) => api.put<{ id: string }>('/push/devices', {
      platform: 'web',
      endpoint: json.endpoint ?? sub.endpoint,
      p256dh: json.keys?.p256dh,
      auth: json.keys?.auth,
    }, { signal }), 10000);
    if (version !== tokens.version()) throw new ApiError(401, 'invalid_access_token');
    storeDevice(device.id);
    return 'on';
  } catch (e) {
    if (!previous && !storedDevice()) await bounded(() => sub.unsubscribe(), 2000).catch(() => {});
    throw e;
  }
}

/** Turn push off on this browser: unsubscribe and remove the device on the server (also used at sign-out). */
async function unsubscribe() {
  if (supported()) {
    try {
      const sub = await (await registration())?.pushManager.getSubscription();
      if (!storedDevice()) await sub?.unsubscribe();
    } catch {
      /* the browser copy may already be gone */
    }
  }
}

export async function disablePush(timeout = 10000): Promise<PushState> {
  const id = storedDevice();
  const stamp = generation();
  // Keep the server ID on a transient failure so the next tap can retry the same deletion.
  if (id) {
    try {
      await bounded((signal) => api.del(`/push/devices/${encodeURIComponent(id)}`, { signal }), timeout);
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 404) throw e;
      // A different account can now own the platform subscription. Leave it intact.
      if (generation() === stamp) rememberOwner(null);
      return 'off';
    }
  }
  if (storedDevice() === id && generation() === stamp) {
    storeDevice(null);
    await bounded(unsubscribe, 1500).catch(() => {});
  }
  if (!supported()) return isIosBrowserTab() ? 'ios-install' : 'unsupported';
  return Notification.permission === 'denied' ? 'denied' : 'off';
}

/** Sign-out: best effort, never blocks the sign-out itself. */
export async function forgetPushDevice(localOnly = false): Promise<void> {
  const id = storedDevice();
  if (!id) return;
  const stamp = generation();
  const version = tokens.version();
  if (!localOnly) {
    try {
      await disablePush(1800);
      return;
    } catch {
      // If the server is unreachable, stop local delivery independently.
    }
  }
  if (version === tokens.version() && storedDevice() === id && ownsGeneration(stamp)) {
    storeDevice(null);
    await bounded(unsubscribe, 1000).catch(() => {});
  }
}
