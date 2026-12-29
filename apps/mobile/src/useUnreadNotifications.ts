import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { ApiError, api } from './api';
import { useAuth } from './auth';
import { loadSoundPref, playNotifySound } from './notifySound';
import { needsAccountSetup } from './shared';

export const POLL_MS = 30_000;
interface Unread {
  count: number | null;
  refresh: () => Promise<void>;
}

export const UnreadContext = createContext<Unread | null>(null);

export function useUnread() {
  const value = useContext(UnreadContext);
  if (!value) throw new Error('Missing unread notification provider');
  return value;
}

/** One count for the dock, Settings and the inbox. A late poll must not
 * restore a badge cleared by a newer read, or play a spurious sound. */
export function useUnreadNotifications(): Unread {
  const { user } = useAuth();
  const userId = needsAccountSetup(user) ? null : user?.id ?? null;
  const [state, setState] = useState<{ id: string; n: number } | null>(null);
  const current = useRef<{ id: string; poll: () => Promise<void> } | null>(null);
  const refresh = useCallback(async () => {
    const active = current.current;
    if (active?.id === userId) await active.poll();
  }, [userId]);
  useEffect(() => {
    if (!userId) return;
    void loadSoundPref();
    let stopped = false;
    let prev: number | null = null;
    let active: AbortController | undefined;
    const poll = async () => {
      if (stopped || (Platform.OS !== 'web' && AppState.currentState === 'background')) return;
      active?.abort();
      const controller = new AbortController();
      active = controller;
      try {
        const { unread_count: n } = await api.get<{ unread_count: number }>('/notifications/unread-count', {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (prev !== null && n > prev) playNotifySound();
        prev = n;
        setState({ id: userId, n });
      } catch (e) {
        if (controller.signal.aborted) return;
        if (e instanceof ApiError && e.status === 403) {
          stopped = true;
          clearInterval(timer);
        }
        // The inbox can still use its visible rows if the total cannot be read.
        setState(null);
      }
    };
    current.current = { id: userId, poll };
    const timer = setInterval(() => void poll(), POLL_MS);
    const foreground = Platform.OS !== 'web' && AppState.addEventListener('change', next => {
      if (next === 'active') void poll();
      else active?.abort();
    });
    void poll();
    return () => {
      stopped = true;
      current.current = null;
      active?.abort();
      clearInterval(timer);
      if (foreground) foreground.remove();
    };
  }, [userId]);
  return { count: userId ? (state?.id === userId ? state.n : null) : 0, refresh };
}
