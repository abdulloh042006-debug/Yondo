import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, onSessionExpired, tokens } from './client';

const json = (status: number, body: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => {
  sessionStorage.clear();
  tokens.clear();
});
afterEach(() => vi.restoreAllMocks());

describe('api client', () => {
  it('turns a structured error into ApiError (code, status, request id, field names)', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      json(422, { code: 'validation_error', message: 'English text', request_id: 'r-1', errors: [{ loc: ['body', 'age'], msg: 'x' }] }),
    );
    const err = (await api.get('/x').catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.code).toBe('validation_error');
    expect(err.requestId).toBe('r-1');
    expect(err.fields.age).toBeTruthy();
    expect(err.message).not.toContain('English text'); // UI text never comes from the server message
  });

  it('503 is flagged unavailable; network failures too', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json(503, { code: 'payment_provider_unavailable', message: 'm' }));
    expect(((await api.get('/x').catch((e) => e)) as ApiError).unavailable).toBe(true);
    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('offline'));
    const net = (await api.get('/x').catch((e) => e)) as ApiError;
    expect(net.code).toBe('network_error');
    expect(net.unavailable).toBe(true);
  });

  it('sends the bearer token and refreshes once on 401, then retries', async () => {
    tokens.set({ access_token: 'old', refresh_token: 'r1' });
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json(401, { code: 'invalid_access_token', message: '' }))
      .mockResolvedValueOnce(json(200, { access_token: 'new', refresh_token: 'r2', expires_in: 1 }))
      .mockResolvedValueOnce(json(200, { ok: true }));
    expect(await api.get('/secure')).toEqual({ ok: true });
    const retry = spy.mock.calls[2][1] as RequestInit;
    expect((retry.headers as Record<string, string>).Authorization).toBe('Bearer new');
    expect(spy).toHaveBeenCalledTimes(3);
  });

  it('clears the session and notifies listeners when refresh fails', async () => {
    tokens.set({ access_token: 'old', refresh_token: 'bad' });
    const expired = vi.fn();
    const off = onSessionExpired(expired);
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(json(401, { code: 'invalid_access_token', message: '' }))
      .mockResolvedValueOnce(json(401, { code: 'invalid_refresh_token', message: '' }));
    await expect(api.get('/secure')).rejects.toBeInstanceOf(ApiError);
    expect(tokens.has()).toBe(false);
    expect(expired).toHaveBeenCalled();
    off();
  });

  it('a wrong current password (401 invalid_credentials) is a form error: no refresh, the session stays', async () => {
    tokens.set({ access_token: 'a', refresh_token: 'r' });
    const expired = vi.fn();
    const off = onSessionExpired(expired);
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json(401, { code: 'invalid_credentials', message: '' }));
    const err = (await api.put('/auth/password', { current_password: 'x', new_password: 'y' }).catch((e) => e)) as ApiError;
    expect(err.code).toBe('invalid_credentials');
    expect(spy).toHaveBeenCalledTimes(1);
    expect(tokens.has()).toBe(true);
    expect(expired).not.toHaveBeenCalled();
    off();
  });

  it('anonymous requests never carry credentials; 204 resolves to undefined', async () => {
    tokens.set({ access_token: 'secret', refresh_token: 'r' });
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 204 }));
    expect(await api.del('/x', { anonymous: true })).toBeUndefined();
    const headers = (spy.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  it('raw uploads keep the image content type', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(json(201, { id: '1' }));
    await api.upload('/photos', new Blob(['x'], { type: 'image/png' }));
    expect(((spy.mock.calls[0][1] as RequestInit).headers as Record<string, string>)['Content-Type']).toBe('image/png');
  });
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

const pair = (name: string) => ({ access_token: name, refresh_token: `refresh-${name}` });
const expiredResponse = () => json(401, { code: 'invalid_access_token' });

describe('session changes during network requests', () => {
  it.each([503, 429, 200, 0])('keeps the session on a transient or malformed refresh (%i)', async (status) => {
    tokens.set(pair('current'));
    const expired = vi.fn();
    const off = onSessionExpired(expired);
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(expiredResponse()).mockImplementationOnce(async () => {
      if (status === 0) throw new TypeError('offline');
      return json(status, {});
    });
    try {
      await expect(api.get('/secure')).rejects.toMatchObject({ status: status === 200 ? 503 : status });
      expect(sessionStorage.getItem('yondo.access')).toBe('current');
      expect(expired).not.toHaveBeenCalled();
    } finally { off(); }
  });

  it('late unauthorized requests reuse the new access token without rotating twice', async () => {
    tokens.set(pair('old'));
    const slow = deferred<Response>();
    const spy = vi.spyOn(globalThis, 'fetch')
      .mockImplementationOnce(() => slow.promise)
      .mockResolvedValueOnce(expiredResponse())
      .mockResolvedValueOnce(json(200, pair('new')))
      .mockResolvedValueOnce(json(200, { fresh: true }))
      .mockResolvedValueOnce(json(200, { delayed: true }));
    const request = api.get('/slow');
    expect(await api.get('/fast')).toEqual({ fresh: true });
    slow.resolve(expiredResponse());
    expect(await request).toEqual({ delayed: true });
    expect(spy).toHaveBeenCalledTimes(5);
    expect(spy.mock.calls[4][1]?.headers).toMatchObject({ Authorization: 'Bearer new' });
  });

  it('parallel unauthorized requests share one refresh', async () => {
    tokens.set(pair('old'));
    const rotate = deferred<Response>();
    const spy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(expiredResponse()).mockResolvedValueOnce(expiredResponse())
      .mockImplementationOnce(() => rotate.promise)
      .mockResolvedValueOnce(json(200, { ok: true })).mockResolvedValueOnce(json(200, { ok: true }));
    const requests = Promise.all([api.get('/one'), api.get('/two')]);
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(3));
    rotate.resolve(json(200, pair('new')));
    expect(await requests).toEqual([{ ok: true }, { ok: true }]);
    expect(spy.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it.each(['logout', 'switch', 'revoked'])('a delayed refresh cannot undo a %s or replay a write for another user', async (change) => {
    tokens.set(pair('first'));
    const rotate = deferred<Response>();
    const spy = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(expiredResponse())
      .mockImplementationOnce(() => rotate.promise)
      .mockResolvedValueOnce(json(200, { changed: true }));
    const request = api.post('/bookings/b1/cancel', {});
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(2));
    if (change === 'logout') tokens.clear();
    else tokens.set(pair('second'));
    rotate.resolve(change === 'revoked' ? expiredResponse() : json(200, pair('first-rotated')));
    await expect(request).rejects.toBeInstanceOf(ApiError);
    expect(sessionStorage.getItem('yondo.access')).toBe(change === 'logout' ? null : 'second');
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('a successful response from the previous account cannot populate the next one', async () => {
    tokens.set(pair('first'));
    const slow = deferred<Response>();
    vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => slow.promise);
    const request = api.get('/auth/me');
    tokens.set(pair('second'));
    slow.resolve(json(200, { id: 'first' }));
    await expect(request).rejects.toBeInstanceOf(ApiError);
  });

  it('a request-specific 401 after a successful refresh keeps the new session', async () => {
    tokens.set(pair('old'));
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(expiredResponse())
      .mockResolvedValueOnce(json(200, pair('new')))
      .mockResolvedValueOnce(json(401, { code: 'invalid_credentials' }));
    await expect(api.put('/auth/password', {})).rejects.toMatchObject({ code: 'invalid_credentials' });
    expect(sessionStorage.getItem('yondo.access')).toBe('new');
  });
});
