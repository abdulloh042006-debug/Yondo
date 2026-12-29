import { act, fireEvent, render, screen } from '@testing-library/react';
import { Profiler } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { tokens } from '../api/client';
import { getLocaleTag, setUzAlphabet, t } from '../i18n';
import { AuthProvider, useAuth } from './AuthContext';
import { RequireAuth } from './guards';

function View() {
  const { state, logout } = useAuth();
  return <>
    <output>{state.status}</output>
    <button onClick={() => void logout()}>Logout</button>
    {state.status !== 'anon' && <RequireAuth role="admin"><p>Admin content</p></RequireAuth>}
  </>;
}

const mount = () => render(<MemoryRouter><AuthProvider><View /></AuthProvider></MemoryRouter>);
const active = () => Response.json({ id: 'owner', roles: ['admin'], ui_locale: 'uz' });
beforeEach(() => {
  tokens.set({ access_token: 'test-session', refresh_token: 'test-refresh' });
});
afterEach(() => {
  tokens.clear();
  setUzAlphabet('2026');
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('hides protected screens during a service outage and recovers the same session on retry', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({}, { status: 503 })).mockResolvedValueOnce(active());
  mount();
  expect(await screen.findByText('unavailable')).toBeVisible();
  expect(screen.queryByText('Admin content')).toBeNull();
  expect(tokens.has()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: t('common.retry') }));
  expect(await screen.findByText('Admin content')).toBeVisible();
});

it('signs out locally even if the server hangs and ignores a late profile response', async () => {
  vi.useFakeTimers();
  let resolve!: (user: Response) => void;
  const me = new Promise<Response>((done) => { resolve = done; });
  vi.spyOn(globalThis, 'fetch').mockImplementationOnce(() => me).mockImplementation(() => new Promise(() => {}));
  mount();
  fireEvent.click(screen.getByText('Logout'));
  await act(() => vi.advanceTimersByTimeAsync(7100));
  expect(tokens.has()).toBe(false);
  await act(async () => { resolve(active()); });
  expect(screen.getByText('anon')).toBeVisible();
  expect(screen.queryByText('Admin content')).toBeNull();
});

const profile = { id: 'owner', roles: ['admin'], date_of_birth: '1996-01-02', ui_locale: 'uz-Latn-2026' };

it.each([{ password_setup_required: true }, { age_restricted: true }, { date_of_birth: null }])(
  'does not write preferences during setup %j', async (gate) => {
    const requests = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ ...profile, ...gate, ui_locale: null }));
    mount();
    await screen.findByText('authed');
    act(() => setUzAlphabet('1995'));
    expect(requests).toHaveBeenCalledTimes(1);
  },
);

it('keeps the last spelling after a slow save, without applying a stale profile', async () => {
  let finish!: (response: Response) => void;
  const slow = new Promise<Response>((resolve) => { finish = resolve; });
  const requests = vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(profile))
    .mockImplementationOnce(() => slow)
    .mockResolvedValueOnce(Response.json(profile));
  mount();
  await screen.findByText('Admin content');
  act(() => setUzAlphabet('1995'));
  act(() => setUzAlphabet('2026'));
  expect(requests).toHaveBeenCalledTimes(2);
  await act(async () => { finish(Response.json({ ...profile, roles: [], ui_locale: 'uz-Latn-1995' })); });
  expect(getLocaleTag()).toBe('uz-Latn-2026');
  expect(screen.getByText('Admin content')).toBeVisible();
  expect(requests).toHaveBeenCalledTimes(3);
  expect(JSON.parse(String(requests.mock.calls[2][1]?.body))).toEqual({ ui_locale: 'uz-Latn-2026' });
});

it('observes the first local choice as soon as the account screen is committed', async () => {
  const requests = vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(profile))
    .mockResolvedValueOnce(Response.json({ ...profile, ui_locale: 'uz-Latn-1995' }));
  // Probe the first committed screen before React runs its passive effects.
  let selected = false;
  const choose = () => {
    if (!selected && screen.queryByText('Admin content')) {
      selected = true;
      setUzAlphabet('1995');
    }
  };
  render(<MemoryRouter><Profiler id="account" onRender={choose}><AuthProvider><View /></AuthProvider></Profiler></MemoryRouter>);
  await screen.findByText('Admin content');
  expect(selected).toBe(true);
  expect(requests).toHaveBeenCalledTimes(2);
  expect(JSON.parse(String(requests.mock.calls[1][1]?.body))).toEqual({ ui_locale: 'uz-Latn-1995' });
  expect(getLocaleTag()).toBe('uz-Latn-1995');
});

it('does not send queued locale changes after a session ends', async () => {
  let finish!: (response: Response) => void;
  const slow = new Promise<Response>((resolve) => { finish = resolve; });
  const requests = vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(profile))
    .mockImplementationOnce(() => slow);
  mount();
  await screen.findByText('Admin content');
  act(() => setUzAlphabet('1995'));
  act(() => setUzAlphabet('2026'));
  tokens.clear();
  await act(async () => { finish(Response.json({ ...profile, ui_locale: 'uz-Latn-1995' })); });
  expect(getLocaleTag()).toBe('uz-Latn-2026');
  expect(requests).toHaveBeenCalledTimes(2);
});
