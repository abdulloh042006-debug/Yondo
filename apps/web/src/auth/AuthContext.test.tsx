import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { tokens } from '../api/client';
import { t } from '../i18n';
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
