import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useCompanionPhoto } from './useCompanionPhoto';

it('does not carry a previous card or account URL into the next photo', async () => {
  let finish!: (value: { url: string }) => void;
  const get = vi.fn()
    .mockResolvedValueOnce({ url: 'first' })
    .mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }))
    .mockRejectedValueOnce(new Error('hidden'));
  const { result, rerender } = renderHook(
    ({ id, user }) => useCompanionPhoto(get, id, 'photo', user),
    { initialProps: { id: 'one', user: 'a' } },
  );
  await waitFor(() => expect(result.current).toBe('first'));
  expect(get).toHaveBeenCalledWith('/discovery/companions/one/photos/photo/download', {
    anonymous: false, query: { viewer_required: true },
  });
  rerender({ id: 'two', user: 'a' });
  expect(result.current).toBeUndefined();
  rerender({ id: 'two', user: 'b' });
  await waitFor(() => expect(result.current).toBeNull());
  await act(async () => finish({ url: 'old-account' }));
  expect(result.current).toBeNull();
});
