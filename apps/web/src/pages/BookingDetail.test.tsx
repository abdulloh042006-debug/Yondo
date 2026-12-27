import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { t } from '../i18n';

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 'cust' } }) }));
vi.mock('../api/client', async (orig) => {
  const real = await orig<typeof import('../api/client')>();
  return { ...real, api: { ...real.api, get, post } };
});
import { ToastProvider } from '../ui/feedback';
import { BookingDetail } from './BookingDetail';

const booking = {
  id: 'b1', customer_id: 'cust', profile_id: 'p1', service_id: 's1', service_code: 'walking', service_description: '',
  status: 'accepted', starts_at: '2099-01-10T06:00:00Z', ends_at: '2099-01-10T07:00:00Z', timezone: 'Asia/Tashkent',
  duration_minutes: 60, meeting_place: 'Park', price_minor: 1500000, currency: 'UZS', created_at: '2026-10-23T00:00:00Z',
  customer_contract_accepted_at: null, companion_contract_accepted_at: null,
};

describe('BookingDetail', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); });

  it('distinguishes messages from the other participant from system events without account IDs', async () => {
    get.mockImplementation(async (path: string) => path === '/bookings/b1' ? booking :
      path.endsWith('/messages') ? [
        { id: '1', sender_id: null, kind: 'system', system_code: 'booking_requested', created_at: booking.created_at },
        { id: '2', sender_id: null, kind: 'text', body: 'DEMO meeting place', created_at: booking.created_at },
      ] : []);
    post.mockResolvedValue({});
    render(<MemoryRouter initialEntries={['/bookings/b1']}><ToastProvider><Routes>
      <Route path="/bookings/:id" element={<BookingDetail />} />
    </Routes></ToastProvider></MemoryRouter>);
    const received = (await screen.findByText('DEMO meeting place')).closest('li');
    expect(received).toHaveClass('them');
    expect(received).toHaveTextContent(t('bd.chat.them'));
    expect(screen.getByText(t('sys.booking_requested')).closest('li')).toHaveClass('system');
  });

  it.each([
    { status: 'pending', label: 'Tasdiq kutilmoqda', waiting: true },
    { status: 'failed', label: 'Amalga oşmadi', waiting: false },
  ])('payment: a $status bill allows exactly the appropriate action', async ({ status, label, waiting }) => {
    const checkout = 'https://payment.example.test/issued';
    get.mockImplementation((path: string) => Promise.resolve(
      path === '/bookings/b1' ? booking : path === '/payments/bookings/b1'
        ? [{ id: 'payment-1', status, checkout_url: checkout }] : [],
    ));
    render(
      <MemoryRouter initialEntries={['/bookings/b1']}>
        <ToastProvider>
          <Routes>
            <Route path="/bookings/:id" element={<BookingDetail />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByText(`Tölov holati: ${label}`)).toBeInTheDocument();
    const link = screen.queryByRole('link', { name: t('bd.pay.open') });
    const banner = screen.queryByText(/Tölov sahifasi yaratildi/);
    if (waiting) {
      expect(link).toHaveAttribute('href', checkout);
      expect(banner).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: t('bd.pay.retry') })).toBeNull();
    } else {
      expect(link).toBeNull();
      expect(banner).toBeNull();
      post.mockResolvedValueOnce({ id: 'payment-2', status: 'pending', checkout_url: checkout });
      await userEvent.click(screen.getByRole('button', { name: t('bd.pay.retry') }));
      expect(post.mock.calls[0][2].headers['Idempotency-Key']).toBe('booking:b1:payment-1');
      expect(await screen.findByRole('link', { name: t('bd.pay.open') })).toHaveAttribute('href', checkout);
      expect(screen.queryByRole('button', { name: t('bd.pay.retry') })).toBeNull();
    }
    expect(screen.queryByRole('button', { name: 'Tölovga ötiş' })).not.toBeInTheDocument();
  });
  it('hides checkout from the companion even if an old API sends a URL', async () => {
    get.mockImplementation(async (path: string) => path === '/bookings/b1' ? { ...booking, customer_id: 'other' } :
      path === '/payments/bookings/b1' ? [{ id: 'p1', status: 'pending', checkout_url: 'https://payment.example.test' }] : []);
    render(<MemoryRouter initialEntries={['/bookings/b1']}><ToastProvider><Routes>
      <Route path="/bookings/:id" element={<BookingDetail />} />
    </Routes></ToastProvider></MemoryRouter>);
    expect(await screen.findByText(t('bd.pay.customerOnly'))).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: t('bd.pay.open') })).toBeNull();
    expect(screen.queryByRole('button', { name: t('bd.pay.button') })).toBeNull();
  });

  it('cannot start a bill until history is known, and recovers through Retry', async () => {
    let first = true;
    get.mockImplementation(async (path: string) => {
      if (path === '/bookings/b1') return booking;
      if (path === '/payments/bookings/b1' && first) {
        first = false;
        throw new ApiError(503, 'unavailable');
      }
      return [];
    });
    render(<MemoryRouter initialEntries={['/bookings/b1']}><ToastProvider><Routes>
      <Route path="/bookings/:id" element={<BookingDetail />} />
    </Routes></ToastProvider></MemoryRouter>);
    const retry = await screen.findByRole('button', { name: t('common.retry') });
    expect(screen.queryByRole('button', { name: t('bd.pay.button') })).toBeNull();
    await userEvent.click(retry);
    expect(await screen.findByRole('button', { name: t('bd.pay.button') })).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('payment: 503 is shown as "unavailable" (never declined), retries reuse one Idempotency-Key', async () => {
    get.mockImplementation((path: string) => Promise.resolve(path === '/bookings/b1' ? booking : []));
    post.mockRejectedValue(new ApiError(503, 'payment_provider_unavailable'));
    render(
      <MemoryRouter initialEntries={['/bookings/b1']}>
        <ToastProvider>
          <Routes>
            <Route path="/bookings/:id" element={<BookingDetail />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    );
    const pay = await screen.findByRole('button', { name: 'Tölovga ötiş' });
    await userEvent.click(pay);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Tölov xizmati hozirça ulanmagan.');
    expect(alert).toHaveClass('banner');
    await userEvent.click(pay);
    const keys = post.mock.calls.map((c) => (c[2] as { headers: Record<string, string> }).headers['Idempotency-Key']);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    expect(screen.getByText('Uçraşuv bosqiçi bron tasdiqlangaç (tölovdan keyin) oçiladi.')).toBeInTheDocument();
    expect(screen.getByText('Şarhni uçraşuv yakunlangaç qoldirasiz.')).toBeInTheDocument();
  });
});

describe('BookingDetail meeting status', () => {
  beforeEach(() => { get.mockReset(); post.mockReset(); });

  it('shows a local retry after a status failure and refreshes arrivals without any mutation', async () => {
    let attempts = 0;
    get.mockImplementation(async (path: string) => {
      if (path === '/bookings/b1') return { ...booking, status: 'confirmed' };
      if (path === '/meetings/bookings/b1') {
        attempts++;
        if (attempts === 1) throw new ApiError(503, 'unavailable');
        return { booking_status: 'confirmed', arrived_count: attempts === 2 ? 1 : 2 };
      }
      return [];
    });
    render(
      <MemoryRouter initialEntries={['/bookings/b1']}>
        <ToastProvider>
          <Routes>
            <Route path="/bookings/:id" element={<BookingDetail />} />
          </Routes>
        </ToastProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t('common.retry') }));
    const start = await screen.findByRole('button', { name: t('bd.meet.start') });
    expect(start).toBeDisabled();
    expect(screen.getByText(t('bd.meet.arrived', { n: 1 }))).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: t('bd.meet.refresh') }));
    expect(await screen.findByText(t('bd.meet.arrived', { n: 2 }))).toBeInTheDocument();
    expect(start).toBeEnabled();
    expect(attempts).toBe(3);
    expect(post).not.toHaveBeenCalled();
  });
});
