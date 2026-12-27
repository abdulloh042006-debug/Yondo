/**
 * Android push (FCM) for the Expo app (docs/push-notifications.md). Permission is asked only after the user taps
 * "Yoqish" (the one-time card after sign-in, or the Settings switch). Flow: Android 13+ POST_NOTIFICATIONS prompt →
 * getDevicePushTokenAsync (the raw FCM token) → PUT /push/devices. Off / sign-out = DELETE /push/devices/{id}.
 *
 * A build without google-services.json (no Firebase project yet) cannot get a token: the switch then says push is
 * not set up, and nothing else breaks. iOS push is out of scope (paid Apple account + iOS build).
 */
import { Linking, Platform } from 'react-native';
import { api, ApiError, tokens } from './api';
import { bounded } from '../../web/src/lib/session';
import { getItem, setItem } from './storage';

export type PushState = 'unsupported' | 'unavailable' | 'denied' | 'off' | 'on';
export const CHANNEL_ID = 'yondo';
const DEVICE_KEY = 'yondo.push.device';
const OFFERED_KEY = 'yondo.push.offered';

type Perm = { status: 'granted' | 'denied' | 'undetermined'; canAskAgain?: boolean };
/** The part of expo-notifications this module uses; the web smoke test injects a fake with the same shape. */
export interface NativePush {
  getPermissionsAsync(): Promise<Perm>;
  requestPermissionsAsync(): Promise<Perm>;
  unregisterForNotificationsAsync?(): Promise<void>;
  getDevicePushTokenAsync(): Promise<{ type: string; data: string }>;
  setNotificationChannelAsync(id: string, channel: Record<string, unknown>): Promise<unknown>;
}
type PushConfig = { web: { enabled: boolean }; android: { enabled: boolean } };

export function native(): NativePush | null {
  const fake = (globalThis as { __YONDO_PUSH_FAKE__?: NativePush }).__YONDO_PUSH_FAKE__;
  if (fake) return fake;
  if (Platform.OS !== 'android') return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('expo-notifications') as NativePush;
}

async function serverAndroidEnabled(): Promise<boolean> {
  try {
    return (await bounded((signal) => api.get<PushConfig>('/push/config', { anonymous: true, signal }), 8000)).android.enabled;
  } catch {
    return false;
  }
}

export async function pushState(): Promise<PushState> {
  const n = native();
  if (!n) return 'unsupported';
  if (!(await serverAndroidEnabled())) return 'unavailable';
  const perm = await bounded(() => n.getPermissionsAsync(), 5000);
  if (perm.status === 'denied' && perm.canAskAgain === false) return 'denied';
  const id = await getItem(DEVICE_KEY, 'pref');
  if (perm.status !== 'granted' || !id) return 'off';
  return await ownsDevice(id) ? 'on' : 'off';
}

async function ownsDevice(id: string): Promise<boolean> {
  try {
    await bounded((signal) => api.get(`/push/devices/${encodeURIComponent(id)}`, { signal }), 5000);
    return true;
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return false;
    throw e;
  }
}

/** Android 8+ needs a channel before the first notification; created before the permission prompt (Android 13+). */
async function ensureChannel(n: NativePush) {
  await n.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Yondo',
    importance: 4, // AndroidImportance.HIGH: heads-up banner
    sound: 'yondo_notify.mp3', // variant A "tomchi-rin" (PR #44), bundled by the expo-notifications plugin
    lightColor: '#E8501A',
    vibrationPattern: [0, 200, 120, 200],
  });
}

/** "Yoqish": MUST follow a tap. */
export async function enablePush(): Promise<PushState> {
  const version = tokens.version();
  await setItem(OFFERED_KEY, '1', 'pref');
  const n = native();
  if (!n) return 'unsupported';
  if (!(await serverAndroidEnabled())) return 'unavailable';
  await bounded(() => ensureChannel(n), 5000);
  let perm = await bounded(() => n.getPermissionsAsync(), 5000);
  if (version !== tokens.version()) return 'off';
  if (perm.status !== 'granted') perm = await n.requestPermissionsAsync();
  if (perm.status !== 'granted') return 'denied';
  let token: string;
  try {
    token = (await bounded(() => n.getDevicePushTokenAsync(), 20000)).data;
  } catch {
    return 'unavailable'; // e.g. an APK built without google-services.json
  }
  if (tokens.version() !== version) return 'off';
  const device = await bounded((signal) => api.put<{ id: string }>('/push/devices', { platform: 'android', token }, { signal }), 10000);
  if (tokens.version() !== version) return 'off';
  await setItem(DEVICE_KEY, device.id, 'pref');
  return 'on';
}

/** A refreshed FCM token replaces the old one on the server (only while push is on). */
export async function refreshToken(token: string): Promise<void> {
  const version = tokens.version();
  const id = await getItem(DEVICE_KEY, 'pref');
  if (!id) return;
  try {
    if (!(await ownsDevice(id)) || tokens.version() !== version) return;
    const device = await bounded((signal) => api.put<{ id: string }>('/push/devices', { platform: 'android', token }, { signal }), 10000);
    if (tokens.version() !== version || (await getItem(DEVICE_KEY, 'pref')) !== id) return;
    await setItem(DEVICE_KEY, device.id, 'pref');
    if (device.id !== id) await api.del(`/push/devices/${encodeURIComponent(id)}`);
  } catch {
    /* retried at the next token change or by turning the switch off/on */
  }
}

export async function disablePush(timeout = 10000): Promise<PushState> {
  const id = await getItem(DEVICE_KEY, 'pref');
  if (id) {
    try {
      await bounded((signal) => api.del(`/push/devices/${encodeURIComponent(id)}`, { signal }), timeout);
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 404) throw e;
    }
    // Keep the registration id until the server confirms removal so an offline tap can be retried.
    if ((await getItem(DEVICE_KEY, 'pref')) === id) await setItem(DEVICE_KEY, null, 'pref');
  }
  return native() ? 'off' : 'unsupported';
}

/** Sign-out: this phone stops receiving the account's pushes. Best effort, never blocks sign-out. */
export async function forgetPushDevice(localOnly = false): Promise<void> {
  const id = await getItem(DEVICE_KEY, 'pref');
  if (!id) return;
  const version = tokens.version();
  if (!localOnly) {
    try {
      await disablePush(1800);
      return;
    } catch {
      // Stop native delivery if the registration cannot be deleted while offline.
    }
  }
  if (tokens.version() !== version || (await getItem(DEVICE_KEY, 'pref')) !== id) return;
  await setItem(DEVICE_KEY, null, 'pref');
  const n = native();
  if (n?.unregisterForNotificationsAsync) {
    await bounded(() => n.unregisterForNotificationsAsync!(), 1000).catch(() => {});
  }
}

/** The one-time card after sign-in: only where push can work and was never offered. */
export async function shouldOffer(): Promise<boolean> {
  if (await getItem(OFFERED_KEY, 'pref')) return false;
  return (await pushState()) === 'off';
}
export const markOffered = () => setItem(OFFERED_KEY, '1', 'pref');

export const openSystemSettings = () => Linking.openSettings();
