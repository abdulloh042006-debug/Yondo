import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { playNotifySound } from './notifySound';

export const POLL_MS = 30_000;

export interface UnreadNotifications {
  count: number | null;
  refresh: () => Promise<void>;
}

/**
 * Unread notification count while signed in (polled every POLL_MS). Plays the sound only when the count RISES,
 * never on the first load. Polling stops on 403 (inactive account). Signed out: 0, no requests.
 */
export function useUnreadNotifications(): UnreadNotifications {
  const { user } = useAuth();
  // A setup-time 403 stops the poller, so start only when this account can enter the app.
  const userId = user?.password_setup_required || user?.age_restricted || user?.date_of_birth === null
    ? null : user?.id ?? null;
  const [state, setState] = useState<{ id: string; n: number } | null>(null);
  const currentPoll = useRef<{ id: string; run: () => Promise<void> } | null>(null);
  const refresh = useCallback(async () => {
    const poll = currentPoll.current;
    if (poll?.id === userId) await poll.run();
  }, [userId]);
  useEffect(() => {
    if (!userId) return;
    let stopped = false;
    let prev: number | null = null;
    const ctrl = new AbortController();
    let request = 0;
    const poll = async () => {
      if (stopped) return;
      const sequence = ++request;
      try {
        const res = await api.get<{ unread_count: number }>('/notifications/unread-count', { signal: ctrl.signal });
        if (stopped || sequence !== request) return;
        const n = res.unread_count;
        if (prev !== null && n > prev) playNotifySound();
        prev = n;
        setState({ id: userId, n });
      } catch (e) {
        if (stopped || sequence !== request) return;
        if (e instanceof ApiError && e.status === 403) {
          stopped = true;
          clearInterval(timer);
        }
        /* other failures: keep the last count, try again next tick */
      }
    };
    currentPoll.current = { id: userId, run: poll };
    void poll();
    const timer = setInterval(() => void poll(), POLL_MS);
    return () => {
      stopped = true;
      currentPoll.current = null;
      ctrl.abort();
      clearInterval(timer);
    };
  }, [userId]);
  return { count: userId ? (state?.id === userId ? state.n : null) : 0, refresh };
}
