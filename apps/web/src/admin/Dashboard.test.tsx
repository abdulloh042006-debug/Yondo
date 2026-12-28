import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { t } from '../i18n';
import { Dashboard } from './Dashboard';

const get = vi.hoisted(() => vi.fn());
vi.mock('../api/client', async (orig) => ({
  ...await orig<typeof import('../api/client')>(), api: { get },
}));
vi.mock('../ui/motion', () => ({
  Item: ({ children }: { children: React.ReactNode }) => children,
  Counter: ({ value }: { value: number }) => <b>{value}</b>,
}));

it('shows full counts above 100 without fetching applicants or implying a pending count of zero', async () => {
  let finishSafety: (value: unknown) => void = () => {};
  get.mockImplementation((path: string) => {
    if (path === '/admin/safety/summary') return new Promise((resolve) => { finishSafety = resolve; });
    if (path === '/admin/summary') return Promise.resolve({
      users: 250, bookings: 53, payments: 17, open_reports: 9, submitted_applications: 132, pending_profiles: 101,
    });
    throw new Error('A summary should not request individual records');
  });
  render(<MemoryRouter><Dashboard /></MemoryRouter>);
  expect(get.mock.calls.map(([path]) => path).sort()).toEqual(['/admin/safety/summary', '/admin/summary']);
  expect(screen.queryByText('0')).toBeNull();
  finishSafety({ open_reports: 9, unacknowledged_sos: 3, emergency_dispatch_configured: false });
  expect(await screen.findByText('132')).toBeInTheDocument();
  expect(screen.getByText('101')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: new RegExp(t('admin.dash.apps')) })).toHaveAttribute('href', '/admin/applications?status=submitted');
  expect(screen.getByRole('link', { name: new RegExp(t('admin.dash.sos')) })).toHaveAttribute('href', '/admin/safety?tab=sos');
});
