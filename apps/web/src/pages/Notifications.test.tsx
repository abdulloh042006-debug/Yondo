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

// Let the real consent gate, list and unread requests settle before querying the UI.
// A role lookup on a 50-row list can otherwise starve the mocked microtasks on slow runners.
const mount = () => act(async () => render(
  <MemoryRouter initialEntries={['/notifications']}>
    <ToastProvider>
      <Routes>
        <Route element={<Layout />}>
          <Route path="bookings/:id" element={<p>DEMO booking</p>} />
          <Route path="notifications" element={<Notifications />} />
        </Route>
      </Routes>
    </ToastProvider>
  </MemoryRouter>,
));

describe('Notifications', () => {
  it('gives an empty inbox a booking shortcut without duplicating the signed-in footer', async () => {
    get.mockImplementation(async (path: string) => {
      if (path === '/notifications') return [];
      if (path === '/notifications/unread-count') return { unread_count: 0 };
      return { required: [] };
    });
    const { container } = await mount();
    expect(screen.getByRole('heading', { name: t('notif.empty') })).toBeInTheDocument();
    expect(screen.getByText(t('notif.emptyBody'))).toBeInTheDocument();
    expect(container.querySelector('main .empty-list a')).toHaveAttribute('href', '/bookings');
    expect(container.querySelector('.site-foot')).not.toBeInTheDocument();
    expect(container.querySelector('.empty-mark')).toHaveAttribute('aria-hidden', 'true');
  });

  it('can clear an unread notice outside the latest 50 and refreshes the navigation dot immediately', async () => {
    post.mockImplementation(async () => { total = 0; return { marked_count: 1 }; });
    const { container } = await mount();
    await waitFor(() => expect(screen.getAllByText(t('notif.generic'))).toHaveLength(50));
    expect(container.querySelector('.topnav .unread-dot')).toBeInTheDocument();
    expect(screen.queryByText(t('notif.new'))).not.toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: t('notif.readAll') })));
    await waitFor(() => expect(container.querySelector('.topnav .unread-dot')).not.toBeInTheDocument());
    expect(screen.queryByRole('button', { name: t('notif.readAll') })).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledExactlyOnceWith('/notifications/read-all');
    expect(get.mock.calls.filter(([path]) => path === '/notifications')).toHaveLength(2);
    expect(get.mock.calls.filter(([path]) => path === '/notifications/unread-count')).toHaveLength(2);
  });

  it('opens a booking and updates the header count even after leaving the list', async () => {
    const notice = { ...newerRead[0], id: 'n1', booking_id: 'b1', read_at: null, kind: 'booking_requested' };
    get.mockImplementation(async (path: string) => {
      if (path === '/notifications') return [notice];
      if (path === '/notifications/unread-count') return { unread_count: total };
      return { required: [] };
    });
    post.mockImplementation(async () => { total = 0; return { ...notice, read_at: when }; });
    const { container } = await mount();
    fireEvent.click(await screen.findByRole('link', { name: t('notif.open') }));
    await screen.findByText('DEMO booking');
    expect(post).toHaveBeenCalledExactlyOnceWith('/notifications/n1/read');
    await waitFor(() => expect(container.querySelector('.topnav .unread-dot')).toBeNull());
  });

  it('can reach and mark an older gift notice without any booking or internal identifier link', async () => {
    const old = { ...newerRead[0], id: 'old', kind: 'gift_delivered', gift_order_id: 'private' };
    get.mockImplementation(async (path: string, { query }) => {
      if (path === '/notifications') {
        expect(query.limit).toBe(51);
        const notice = { ...old, read_at: total ? null : when };
        return query.offset === 50 ? [notice] : [...newerRead, notice];
      }
      if (path === '/notifications/unread-count') return { unread_count: total };
      return { required: [] };
    });
    post.mockRejectedValueOnce(new Error('offline')).mockImplementation(async () => { total = 0; return old; });
    const { container } = await mount();
    const more = await screen.findByRole('button', { name: t('common.next') });
    expect(screen.queryByText(t('notif.kind.gift_delivered'))).toBeNull();
    await act(async () => fireEvent.click(more));
    const button = await screen.findByRole('button', { name: t('notif.read') });
    expect(screen.queryByText(/private/)).toBeNull();
    await act(async () => fireEvent.click(button));
    await screen.findByText(t('notif.readError'));
    expect(button).toBeEnabled();
    await act(async () => fireEvent.click(button));
    await waitFor(() => expect(screen.queryByRole('button', { name: t('notif.read') })).toBeNull());
    expect(post).toHaveBeenLastCalledWith('/notifications/old/read');
    expect(container.querySelector('.topnav .unread-dot')).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: t('common.prev') })));
    await screen.findByRole('button', { name: t('common.next') });
  });

  it('does not lose a booking receipt while another notice is still being marked', async () => {
    total = 2;
    const gift = { ...newerRead[0], id: 'gift', read_at: null, kind: 'gift_delivered' };
    const booking = { ...gift, id: 'booking', booking_id: 'b1', kind: 'booking_requested' };
    get.mockImplementation(async (path: string) => {
      if (path === '/notifications') return [gift, booking];
      if (path === '/notifications/unread-count') return { unread_count: total };
      return { required: [] };
    });
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => { finish = resolve; });
    post.mockImplementation(async (path: string) => {
      if (path === '/notifications/gift/read') await pending;
      total--;
    });
    const { container } = await mount();
    fireEvent.click(await screen.findByRole('button', { name: t('notif.read') }));
    fireEvent.click(screen.getByRole('link', { name: t('notif.open') }));
    await screen.findByText('DEMO booking');
    expect(post.mock.calls.map(([path]) => path)).toEqual(['/notifications/gift/read', '/notifications/booking/read']);
    await act(async () => finish());
    await waitFor(() => expect(container.querySelector('.topnav .unread-dot')).toBeNull());
    expect(total).toBe(0);
  });

  it('offers no bulk action if the account-wide unread count is zero', async () => {
    total = 0;
    const { container } = await mount();
    await waitFor(() => expect(screen.getAllByText(t('notif.generic'))).toHaveLength(50));
    expect(container.querySelector('.topnav .unread-dot')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: t('notif.readAll') })).not.toBeInTheDocument();
  });

  it('keeps the action available and does not clear the dot when the request fails', async () => {
    post.mockRejectedValue(new Error('fixture failure'));
    const { container } = await mount();
    const button = await screen.findByRole('button', { name: t('notif.readAll') });
    await act(async () => fireEvent.click(button));
    expect(screen.getByText(t('common.actionFailed'))).toBeInTheDocument();
    expect(button).toBeEnabled();
    expect(container.querySelector('.topnav .unread-dot')).toBeInTheDocument();
    expect(get.mock.calls.filter(([path]) => path === '/notifications/unread-count')).toHaveLength(1);
  });
});
