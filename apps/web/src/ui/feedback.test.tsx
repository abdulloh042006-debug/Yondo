import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { ConfirmDialog, ErrorState } from './feedback';

describe('ConfirmDialog', () => {
  it('blocks the action until a long-enough reason is typed and surfaces server refusals', async () => {
    const onConfirm = vi.fn().mockRejectedValue(new ApiError(409, 'stale_companion_revision'));
    render(
      <ConfirmDialog open title="Rad etiş" body="matn" confirmLabel="Tasdiqlaş" reason={{ label: 'Sabab', min: 8, max: 100 }} onConfirm={onConfirm} onClose={() => {}} />,
    );
    const confirm = screen.getByRole('button', { name: 'Tasdiqlaş' });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Sabab'), 'qisqa');
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Sabab'), ' va yetarli');
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith('qisqa va yetarli');
    expect(await screen.findByRole('alert')).toHaveTextContent('özgargan');
  });

  it('moves focus into the dialog, closes on Escape', async () => {
    const onClose = vi.fn();
    render(<ConfirmDialog open title="T" body="b" confirmLabel="OK" onConfirm={async () => {}} onClose={onClose} />);
    await waitFor(() => expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});

describe('ErrorState', () => {
  it('shows a generic 503 title only once while keeping retry guidance and request ID', () => {
    render(<ErrorState error={new ApiError(503, 'unknown_dependency', 'req-503')} />);
    expect(screen.getByRole('heading')).toHaveTextContent('Xizmat hozirça mavjud emas');
    expect(screen.getByText('Keyinroq urinib köring.')).toBeInTheDocument();
    expect(screen.getByRole('alert').textContent?.match(/Xizmat hozirça mavjud emas/g)).toHaveLength(1);
    expect(screen.getByText(/req-503/)).toBeInTheDocument();
  });

  it('describes 503 as unavailability, not refusal, and offers retry', async () => {
    const retry = vi.fn();
    render(<ErrorState error={new ApiError(503, 'payment_provider_unavailable', 'req-9')} onRetry={retry} />);
    expect(screen.getByText('Xizmat hozirça mavjud emas')).toBeInTheDocument();
    expect(screen.getByText(/req-9/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Qayta uriniş' }));
    expect(retry).toHaveBeenCalled();
  });
});

it('keeps an in-flight irreversible confirmation open until the server responds', async () => {
  let finish!: () => void;
  const onClose = vi.fn();
  const pending = new Promise<void>((resolve) => { finish = resolve; });
  render(<ConfirmDialog open title="Confirm" body="Check" confirmLabel="Submit" onConfirm={() => pending} onClose={onClose} />);
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));
  await userEvent.keyboard('{Escape}');
  expect(onClose).not.toHaveBeenCalled();
  finish();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled());
  await userEvent.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledTimes(1);
});
