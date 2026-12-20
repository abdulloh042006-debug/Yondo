import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../i18n';
import { Layout } from '../ui/Layout';
import { ToastProvider } from '../ui/feedback';
import { Notifications } from './Notifications';

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    state: { status: 'authed' },
    user: { id: 'customer-1', roles: ['customer'], date_of_birth: '1990-01-01' },
  }),
}));
vi.mock('../api/client', async (orig) => {
  const real = await orig<typeof import('../api/client')>();
  return { ...real, api: { ...real.api, get, post } };
});

const when = '2026-12-10T10:00:00Z';
const newerRead = Array.from({ length: 50 }, (_, i) => ({
  id: String(i), booking_id: null, gift_order_id: null, kind: 'test.notice',
  details: {}, created_at: when, read_at: when,
}));
let total: number;

beforeEach(() => {
  total = 1; // The unread notification is older than the 50 fetched rows.
  post.mockReset();
  get.mockReset();
  get.mockImplementation(async (path: string) => {
    if (path === '/notifications') return newerRead;
    if (path === '/notifications/unread-count') return { unread_count: total };
    if (path === '/account/consents') return { required: [] };
    throw new Error(`Unexpected request: ${path}`);
  });
});

const mount = () => render(
  <MemoryRouter initialEntries={['/notifications']}>
    <ToastProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="notifications" element={<Notifications />} />
        </Route>
      </Routes>
    </ToastProvider>
  </MemoryRouter>,
);

describe('Notifications', () => {
  it('can clear an unread notice outside the latest 50 and refreshes the navigation dot immediately', async () => {
    post.mockImplementation(async () => { total = 0; return { marked_count: 1 }; });
    const { container } = mount();
    await waitFor(() => expect(screen.getAllByText('test.notice')).toHaveLength(50));
    expect(container.querySelector('.topnav .unread-dot')).toBeInTheDocument();
    expect(screen.queryByText(t('notif.new'))).not.toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: t('notif.readAll') })));
    await waitFor(() => expect(container.querySelector('.topnav .unread-dot')).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: t('notif.readAll') })).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledExactlyOnceWith('/notifications/read-all');
    expect(get.mock.calls.filter(([path]) => path === '/notifications')).toHaveLength(2);
    expect(get.mock.calls.filter(([path]) => path === '/notifications/unread-count')).toHaveLength(2);
  });

  it('offers no bulk action if the account-wide unread count is zero', async () => {
    total = 0;
    const { container } = mount();
    await waitFor(() => expect(screen.getAllByText('test.notice')).toHaveLength(50));
    expect(container.querySelector('.topnav .unread-dot')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t('notif.readAll') })).not.toBeInTheDocument();
  });

  it('keeps the action available and does not clear the dot when the request fails', async () => {
    post.mockRejectedValue(new Error('fixture failure'));
    const { container } = mount();
    const button = await screen.findByRole('button', { name: t('notif.readAll') });
    await act(async () => fireEvent.click(button));
    expect(screen.getByText(t('common.actionFailed'))).toBeInTheDocument();
    expect(button).toBeEnabled();
    expect(container.querySelector('.topnav .unread-dot')).toBeInTheDocument();
    expect(get.mock.calls.filter(([path]) => path === '/notifications/unread-count')).toHaveLength(1);
  });
});
