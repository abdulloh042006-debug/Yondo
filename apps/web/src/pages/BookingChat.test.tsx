import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../i18n';
import { BookingChat } from './BookingChat';

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
vi.mock('../api/client', async (orig) => ({
  ...await orig<typeof import('../api/client')>(), api: { get, post },
}));

const booking = { id: 'b1', status: 'accepted' } as const;
const timestamp = '2026-12-20T12:00:00Z';
const messages = (start: number, count: number) => Array.from({ length: count }, (_, i) => ({
  id: String(i + start), kind: 'text', body: `DEMO ${i + start}`, sender_id: null, created_at: timestamp,
}));

describe('Booking chat history', () => {
  beforeEach(() => { get.mockReset(); post.mockReset().mockResolvedValue({}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('marks a new last ID read even when the visible window stays full', async () => {
    const timer = vi.spyOn(window, 'setInterval');
    get.mockResolvedValueOnce(messages(1, 50)).mockResolvedValue(messages(2, 50));
    render(<BookingChat booking={booking} userId="me" />);
    await screen.findByText('DEMO 50');
    expect(post).toHaveBeenCalledExactlyOnceWith('/chat/bookings/b1/read');
    const poll = timer.mock.calls.find(([, interval]) => interval === 8000)?.[0] as () => void;
    act(() => poll());
    await screen.findByText('DEMO 51');
    expect(screen.queryByText('DEMO 1')).toBeNull();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    await act(async () => poll());
    expect(post).toHaveBeenCalledTimes(2);
  });

  it('keeps the first displayed ID as cursor, pauses read receipts and returns with the draft', async () => {
    get.mockResolvedValueOnce(messages(1, 51)).mockResolvedValueOnce(messages(1, 1)).mockResolvedValue(messages(1, 51));
    render(<BookingChat booking={booking} userId="me" />);
    const previous = await screen.findByRole('button', { name: t('bd.chat.older') });
    expect(screen.queryByText('DEMO 1')).toBeNull();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'DEMO draft' } });
    fireEvent.click(previous);
    await screen.findByText('DEMO 1');
    expect(get.mock.calls[1][1].query).toEqual({ before: timestamp, before_id: '2', limit: 51 });
    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t('bd.chat.newer') }));
    await screen.findByText('DEMO 51');
    expect(screen.getByRole('textbox')).toHaveValue('DEMO draft');
  });

  it('keeps history readable but disables sending for an own block', async () => {
    get.mockResolvedValue(messages(1, 1));
    render(<BookingChat booking={booking} userId="me" blocked />);
    await screen.findByText('DEMO 1');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText(t('err.chat_blocked'))).toBeInTheDocument();
  });
});
