/** Platform-independent session rotation for the browser and Expo. */
export type TokenPair = { access_token: string; refresh_token: string };
type Storage = {
  access: () => string | null;
  refresh: () => string | null;
  save: (pair: TokenPair | null) => void | Promise<void>;
};
type ErrorFactory = (status: number, code: string) => Error;
const REQUEST_CODES = new Set(['invalid_credentials', 'social_token_invalid', 'social_code_invalid']);

/** Bound network I/O and native promises that might never settle (e.g. a stopped service worker). */
export async function bounded<T>(run: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('timeout'));
    }, ms);
  });
  try {
    return await Promise.race([run(controller.signal), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function invalidSession(res: Response) {
  if (res.status !== 401) return false;
  const problem = await res.clone().json().catch(() => null);
  return !REQUEST_CODES.has(problem?.code);
}

export function sessionClient(base: string, store: Storage, error: ErrorFactory) {
  let version = 0;
  const listeners = new Set<() => void>();
  let pending: { version: number; promise: Promise<void> } | undefined;

  function replace(pair: TokenPair | null) {
    // Only explicit login/logout changes the account boundary. Rotation belongs to
    // the same account and must not invalidate other outstanding requests.
    version++;
    pending = undefined;
    return store.save(pair);
  }

  function assertCurrent(id: number) {
    if (version !== id) throw error(401, 'invalid_access_token');
  }

  async function expire(id: number) {
    if (version !== id) return;
    const saved = replace(null);
    listeners.forEach((listener) => listener());
    await saved;
  }

  async function rotate(id: number, token: string) {
    let res: Response;
    let pair: Partial<TokenPair> | null;
    try {
      ({ res, pair } = await bounded(async (signal) => {
        const response = await fetch(`${base}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ refresh_token: token }),
          signal,
        });
        return { res: response, pair: response.ok ? await response.json().catch(() => null) : null };
      }, 15_000));
    } catch {
      throw error(0, 'network_error');
    }
    assertCurrent(id);
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) await expire(id);
      throw error(res.status, res.status === 401 ? 'invalid_refresh_token' : `http_${res.status}`);
    }
    if (typeof pair?.access_token !== 'string' || !pair.access_token ||
        typeof pair.refresh_token !== 'string' || !pair.refresh_token) {
      throw error(503, 'unavailable');
    }
    await store.save({ access_token: pair.access_token, refresh_token: pair.refresh_token });
  }

  function refresh(id: number) {
    if (pending?.version === id) return pending.promise;
    const token = store.refresh();
    if (!token) return expire(id);
    const promise = rotate(id, token).finally(() => {
      if (pending?.version === id) pending = undefined;
    });
    pending = { version: id, promise };
    return promise;
  }

  async function sendAuthorized(send: (access: string | null) => Promise<Response>, signal?: AbortSignal) {
    const id = version;
    const original = store.access();
    const response = await send(original);
    const invalid = await invalidSession(response);
    assertCurrent(id);
    if (!original || !invalid) return response;
    // A late 401 from the old access token can reuse an already completed refresh.
    if (store.access() === original) await refresh(id);
    assertCurrent(id);
    if (signal?.aborted) throw signal.reason ?? error(0, 'network_error');
    const next = store.access();
    if (!next) throw error(401, 'invalid_access_token');
    const retry = await send(next);
    const rejected = await invalidSession(retry);
    assertCurrent(id);
    if (rejected && store.access() === next) await expire(id);
    return retry;
  }

  return {
    sendAuthorized,
    replace,
    version: () => version,
    onSessionExpired(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
