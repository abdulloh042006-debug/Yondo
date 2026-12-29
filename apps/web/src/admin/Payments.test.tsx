import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { t } from '../i18n';
import { AdminPayments } from './Payments';

const get = vi.hoisted(() => vi.fn());
vi.mock('../api/client', async (orig) => ({
  ...await orig<typeof import('../api/client')>(), api: { get },
}));

it('explains the selected payment queue when both queues are empty', async () => {
  get.mockResolvedValue([]);
  render(<AdminPayments />);
  await screen.findByText(t('admin.payments.none'));
  const received = screen.getByRole('button', { name: t('admin.payments.tabDone') });
  await userEvent.click(received);
  expect(received).toHaveAttribute('aria-pressed', 'true');
  await screen.findByText(t('admin.payments.noneReceived'));
  expect(screen.queryByText(t('admin.payments.none'))).toBeNull();
  expect(get.mock.calls.at(-1)?.[1].query).toMatchObject({ status: 'succeeded', offset: 0 });
  await userEvent.click(screen.getByRole('button', { name: t('admin.payments.tabPending') }));
  await screen.findByText(t('admin.payments.none'));
  expect(screen.queryByText(t('admin.payments.noneReceived'))).toBeNull();
  expect(get.mock.calls.at(-1)?.[1].query).toMatchObject({ status: 'pending', offset: 0 });
});
