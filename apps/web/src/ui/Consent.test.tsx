import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { t } from '../i18n';
import { ApiError } from '../api/client';
import { ConsentGate } from './Consent';

const { get, logout } = vi.hoisted(() => ({ get: vi.fn(), logout: vi.fn() }));
vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'demo', password_setup_required: true }, logout }),
}));
vi.mock('../api/client', async (orig) => ({ ...await orig<typeof import('../api/client')>(), api: { get } }));
const mount = (path = '/') => render(
  <MemoryRouter initialEntries={[path]}><ConsentGate><p>Private content</p></ConsentGate></MemoryRouter>,
);

beforeEach(() => { get.mockReset(); logout.mockReset(); });

it('keeps Help reachable without opening protected content when consent never resolves', async () => {
  get.mockReturnValueOnce(new Promise(() => {}));
  render(
    <MemoryRouter initialEntries={['/account']}>
      <ConsentGate>
        <Routes>
          <Route path="/account" element={<p>Private content</p>} />
          <Route path="/help" element={<h1>Emergency help</h1>} />
        </Routes>
      </ConsentGate>
    </MemoryRouter>,
  );
  expect(screen.queryByText('Private content')).toBeNull();
  const link = screen.getByRole('link', { name: t('help.title') });
  expect(link).toHaveAttribute('href', '/help');
  await userEvent.click(link);
  expect(await screen.findByRole('heading', { name: 'Emergency help' })).toBeVisible();
  expect(screen.queryByText('Private content')).toBeNull();
  expect(get).toHaveBeenCalledTimes(1);
});

it('does not mount protected content while checking consent or when the check fails', async () => {
  get.mockRejectedValueOnce(new ApiError(503, 'unavailable')).mockResolvedValueOnce({ required: [] });
  mount();
  expect(screen.queryByText('Private content')).toBeNull();
  await screen.findByRole('alert');
  expect(screen.queryByText('Private content')).toBeNull();
  expect(screen.getByRole('link', { name: t('help.title') })).toHaveAttribute('href', '/help');
  await userEvent.click(screen.getByRole('button', { name: t('common.retry') }));
  expect(await screen.findByText('Private content')).toBeVisible();
});

it.each(['/terms', '/privacy', '/help'])('keeps %s reachable on a failed consent service', (path) => {
  mount(path);
  expect(screen.getByText('Private content')).toBeVisible();
  expect(get).not.toHaveBeenCalled();
});

it.each([
  { required: '' },
  { required: { length: 0 } },
  { required: [null] },
  { required: [{ document: 'other', version: 'draft' }] },
  { required: [{ document: 'terms' }] },
])('requires a valid document list before opening protected content (%j)', async (body) => {
  get.mockResolvedValueOnce(body);
  mount();
  await screen.findByRole('alert');
  expect(screen.queryByText('Private content')).toBeNull();
  expect(screen.queryByRole('checkbox')).toBeNull();
});
