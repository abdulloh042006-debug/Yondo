import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from './feedback';

function Action() {
  const toast = useToast();
  return <button onClick={() => toast.push('ok', 'DEMO saved')}>Save</button>;
}

it('cancels a pending toast timeout on unmount', () => {
  vi.useFakeTimers();
  const set = vi.spyOn(window, 'setTimeout');
  const clear = vi.spyOn(window, 'clearTimeout');
  try {
    const tree = render(<ToastProvider><Action /></ToastProvider>);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('DEMO saved')).toBeInTheDocument();
    const index = set.mock.calls.findIndex((call) => call[1] === 5200);
    expect(index).toBeGreaterThanOrEqual(0);
    const timer = set.mock.results[index].value;
    tree.unmount();
    expect(clear).toHaveBeenCalledWith(timer);
  } finally {
    set.mockRestore();
    clear.mockRestore();
    vi.useRealTimers();
  }
});
