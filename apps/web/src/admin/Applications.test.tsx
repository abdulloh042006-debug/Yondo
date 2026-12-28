import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { t } from '../i18n';
import { Applications } from './Applications';

const get = vi.hoisted(() => vi.fn());
vi.mock('../api/client', async (orig) => ({
  ...await orig<typeof import('../api/client')>(), api: { get },
}));

function Status() {
  return <output>{useLocation().search}</output>;
}

function show(path = '/admin/applications') {
  render(<MemoryRouter initialEntries={[path]}><Applications /><Status /></MemoryRouter>);
}

const entries = (count: number) => Array.from({ length: count }, (_, i) => ({
  id: String(i), display_name: `DEMO ${i}`, user_id: 'demo', status: 'submitted',
  created_at: '2026-12-20T12:00:00Z',
}));

describe('Application queues', () => {
  beforeEach(() => { get.mockReset(); });

  it('persists All in the URL while sending no status filter to the API', async () => {
    get.mockResolvedValueOnce([]).mockResolvedValueOnce(entries(1));
    show();
    await screen.findByText(t('apps.none'));
    expect(get.mock.calls[0][1].query.status).toBe('submitted');
    const all = screen.getByRole('button', { name: t('discovery.all') });
    await userEvent.click(all);
    expect(all).toHaveAttribute('aria-pressed', 'true');
    await screen.findByText('DEMO 0');
    expect(screen.getByText('?status=all')).toBeInTheDocument();
    expect(get.mock.calls[1][1].query).toEqual({ limit: 26, offset: 0 });
  });

  it('does not offer a non-existent page at an exact page boundary', async () => {
    get.mockResolvedValue(entries(25));
    show('/admin/applications?status=all');
    await screen.findByText('DEMO 24');
    expect(screen.queryByRole('button', { name: t('common.next') })).toBeNull();
  });

  it('reserves the extra row for pagination and lets the admin return from a newly empty page', async () => {
    get.mockResolvedValueOnce(entries(26)).mockResolvedValueOnce([]).mockResolvedValueOnce(entries(2));
    show('/admin/applications?status=all');
    await screen.findByText('DEMO 24');
    expect(screen.queryByText('DEMO 25')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: t('common.next') }));
    await screen.findByText(t('apps.none'));
    expect(get.mock.calls[1][1].query.offset).toBe(25);
    await userEvent.click(screen.getByRole('button', { name: t('common.prev') }));
    await waitFor(() => expect(get.mock.calls[2][1].query.offset).toBe(0));
    await screen.findByText('DEMO 1');
  });
});
