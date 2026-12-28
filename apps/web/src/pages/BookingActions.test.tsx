import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { t } from '../i18n';
import { ToastProvider } from '../ui/feedback';
import { Bookings } from './Bookings';
import { BookingDetail } from './BookingDetail';

const { get, post, put, del, user } = vi.hoisted(() => ({
  get: vi.fn(), post: vi.fn(), put: vi.fn(), del: vi.fn(),
  user: { id: 'viewer', roles: ['customer', 'companion'] },
}));
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user }) }));
vi.mock('../api/client', async (orig) => ({
  ...await orig<typeof import('../api/client')>(), api: { get, post, put, del },
}));

const data = {
  id: 'one', customer_id: user.id as string | null, service_code: 'coffee', status: 'pending',
  starts_at: '2099-01-10T06:00:00Z', ends_at: '2099-01-10T07:00:00Z', duration_minutes: 60,
  meeting_place: 'DEMO Park', price_minor: 2500000, currency: 'UZS',
};

function mount(url = '/bookings/one') {
  render(<MemoryRouter initialEntries={[url]}><ToastProvider><Routes>
    <Route path="/bookings" element={<Bookings />} />
    <Route path="/bookings/:id" element={<BookingDetail />} />
  </Routes></ToastProvider></MemoryRouter>);
}

describe('participant booking actions', () => {
  afterEach(() => vi.unstubAllGlobals());
  beforeEach(() => {
    vi.resetAllMocks();
    get.mockImplementation(async (path: string) => path === '/bookings/one' ? data : []);
  });

  it.each(['pending', 'accepted', 'confirmed', 'active', 'completed', 'cancelled'])(
    'shows one SOS entry only for confirmed or active meetings (%s)', async (status) => {
      get.mockImplementation(async (path: string) => {
        if (path === '/bookings/one') return { ...data, status };
        if (path === '/meetings/bookings/one') return { booking_status: status, arrived_count: 0 };
        return [];
      });
      mount();
      await screen.findByRole('button', { name: t('reportForm.action') });
      const buttons = screen.queryAllByRole('button', { name: t('sos.buttonAria') });
      expect(buttons).toHaveLength(['confirmed', 'active'].includes(status) ? 1 : 0);
    },
  );

  it('keeps a single link per card and makes history beyond the first page reachable', async () => {
    // Use Reveal's no-observer fallback. The jsdom observer never reports visibility.
    vi.stubGlobal('IntersectionObserver', undefined);
    get.mockImplementation(async (path: string, { query }) => path === '/bookings'
      ? query.offset === 0 ? Array.from({ length: 51 }, (_, n) => ({ ...data, id: String(n) })) : [{ ...data, meeting_place: 'Last' }]
      : []);
    mount('/bookings');
    const rows = await screen.findAllByRole('article');
    expect(rows).toHaveLength(50);
    expect(within(rows[0]).getByRole('link', { name: /DEMO Park/ })).toHaveAttribute('href', '/bookings/0');
    expect(within(rows[0]).queryByRole('button')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: t('common.next') }));
    expect(await screen.findByText('Last')).toBeVisible();
    expect(get).toHaveBeenCalledWith('/bookings', expect.objectContaining({ query: { limit: 51, offset: 50 } }));
  });

  it('checks the exact booking before enabling unblock and the composer', async () => {
    get.mockImplementation(async (path: string) => path === '/bookings/one' ? data
      : path === '/safety/blocked-bookings' ? ['one'] : []);
    mount();
    const undo = await screen.findByRole('button', { name: t('block.undo') });
    expect(get).toHaveBeenCalledWith('/safety/blocked-bookings', expect.objectContaining({ query: { booking_id: 'one' } }));
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.click(undo);
    expect(del).toHaveBeenCalledWith('/safety/bookings/one/block');
    expect(await screen.findByRole('textbox')).toBeEnabled();
  });

  it('recovers a failed block lookup without guessing or writing a block', async () => {
    let attempts = 0;
    get.mockImplementation(async (path: string) => {
      if (path === '/bookings/one') return data;
      if (path === '/safety/blocked-bookings' && ++attempts === 1) throw new ApiError(503, 'unavailable');
      return [];
    });
    mount();
    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: t('block.action') })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: t('common.retry') }));
    const block = await screen.findByRole('button', { name: t('block.action') });
    fireEvent.click(block);
    expect(put).not.toHaveBeenCalled();
    const choices = screen.getByRole('group', { name: t('block.action') });
    await userEvent.click(within(choices).getAllByRole('button')[1]);
    await waitFor(() => expect(put).toHaveBeenCalledWith('/safety/bookings/one/block'));
    expect(await screen.findByRole('button', { name: t('block.undo') })).toBeVisible();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('does not let a dual-role customer accept their own booking and requires explicit cancellation', async () => {
    post.mockResolvedValue({ ...data, status: 'cancelled' });
    mount();
    const label = t('bookings.cancel.confirm');
    const cancel = await screen.findByRole('button', { name: label });
    expect(screen.queryByRole('button', { name: t('bookings.accept.confirm') })).toBeNull();
    fireEvent.click(cancel);
    expect(post).not.toHaveBeenCalled();
    await userEvent.click(within(screen.getByRole('group', { name: label })).getAllByRole('button')[1]);
    expect(post).toHaveBeenCalledWith('/bookings/one/cancel', { reason: '' });
    expect(screen.queryByRole('button', { name: label })).toBeNull();
  });

  it('confirms a companion decision and updates just this booking', async () => {
    const request = { ...data, customer_id: null };
    get.mockImplementation(async (path: string) => path === '/bookings/one' ? request : []);
    post.mockResolvedValue({ ...request, status: 'accepted' });
    mount();
    const accept = { name: t('bookings.accept.confirm') };
    await userEvent.click(await screen.findByRole('button', accept));
    expect(post).not.toHaveBeenCalled();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', accept));
    expect(post).toHaveBeenCalledWith('/bookings/one/accept', undefined);
    expect(await screen.findByText(t('bd.pay.customerOnly'))).toBeVisible();
    expect(screen.queryByRole('button', accept)).toBeNull();
  });
});
