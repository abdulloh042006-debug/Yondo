import { sessionClient, type TokenPair } from '../../web/src/lib/session';
import { messageFor, t, type Schemas } from './shared';
import { getItem, setItem } from './storage';

export type { Schemas };

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  constructor(status: number, code: string, requestId?: string) {
    super(messageFor(code, status));
    // Read on every access, so an error on screen follows a language change.
    Object.defineProperty(this, 'message', { get: () => messageFor(code, status), enumerable: false });
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId;
  }
  /** 503 (or no connection) means a dependency is unavailable: never shown as a refusal or "declined". */
  get unavailable(): boolean {
    return this.status === 503 || this.status === 0;
  }
}

/** Empty on the web build = same origin (a reverse proxy routes /api). Phones need the API's LAN/HTTPS URL. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? '').replace(/\/+$/, '');
const BASE = `${API_URL}/api/v1`;
const ACCESS = 'yondo.access';
const REFRESH = 'yondo.refresh';

/* Tokens are read synchronously by every request, so they are cached in memory after `tokens.load()`. */
let access: string | null = null;
let refreshToken: string | null = null;

let saving = Promise.resolve();
const session = sessionClient(BASE, {
  access: () => access,
  refresh: () => refreshToken,
  save(pair) {
    access = pair?.access_token ?? null;
    refreshToken = pair?.refresh_token ?? null;
    // Keep secure-store writes ordered even when sign-out races a token refresh.
    saving = saving.then(async () => {
      await setItem(ACCESS, pair?.access_token ?? null, 'secret');
      await setItem(REFRESH, pair?.refresh_token ?? null, 'secret');
    });
    return saving;
  },
}, (status, code) => new ApiError(status, code));
export const onSessionExpired = session.onSessionExpired;

export const tokens = {
  async load() {
    const id = session.version();
    const [a, r] = await Promise.all([getItem(ACCESS, 'secret'), getItem(REFRESH, 'secret')]);
    if (id === session.version()) {
      access = a;
      refreshToken = r;
    }
  },
  version: session.version,
  has: (): boolean => access !== null,
  set: async (pair: TokenPair) => session.replace(pair),
  clear: async () => session.replace(null),
};

export interface RequestOptions {
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  headers?: Record<string, string>;
  /** Public endpoints skip the bearer header. */
  anonymous?: boolean;
  /** Raw bytes (a photo): sent as the body, typed by `rawType`. */
  raw?: Blob;
  rawType?: string;
  signal?: AbortSignal;
}

export async function request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  const params = Object.entries(opts.query ?? {})
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  const url = `${BASE}${path}${params.length ? `?${params.join('&')}` : ''}`;
  const send = async (access: string | null): Promise<Response> => {
    const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers };
    if (access) headers.Authorization = `Bearer ${access}`;
    if (opts.raw) headers['Content-Type'] = opts.rawType || opts.raw.type;
    else if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    try {
      return await fetch(url, { method, headers, signal: opts.signal, body: opts.raw ?? (opts.body === undefined ? undefined : JSON.stringify(opts.body)) });
    } catch {
      throw new ApiError(0, 'network_error');
    }
  };
  const version = session.version();
  const res = opts.anonymous ? await send(null) : await session.sendAuthorized(send, opts.signal);
  if (res.status === 204) return undefined as T;
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    /* non-JSON bodies (proxy errors) fall through to the status mapping */
  }
  if (!opts.anonymous && version !== session.version() && res.ok) throw new ApiError(401, 'invalid_access_token');
  if (!res.ok) {
    const p = payload as { code?: string; request_id?: string } | null;
    throw new ApiError(res.status, p?.code ?? `http_${res.status}`, p?.request_id);
  }
  return payload as T;
}

export const api = {
  get: <T>(path: string, opts?: RequestOptions) => request<T>('GET', path, opts),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('POST', path, { ...opts, body }),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('PUT', path, { ...opts, body }),
  del: <T>(path: string, opts?: RequestOptions) => request<T>('DELETE', path, opts),
  /** Raw image bytes (the API takes the file as the request body, typed by Content-Type), as the web client. */
  upload: <T>(path: string, raw: Blob, type: string) => request<T>('POST', path, { raw, rawType: type }),
};

export const errorText = (error: unknown): string => (error instanceof ApiError ? error.message : t('common.actionFailed'));
