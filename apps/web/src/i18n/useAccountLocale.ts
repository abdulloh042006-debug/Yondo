import { useEffectEvent, useLayoutEffect } from 'react';
import type { components } from '../api/schema';
import { needsAccountSetup } from '../lib/accountSetup';
import { bounded } from '../lib/session';
import { applyLocaleTag, getLocaleTag, onLocaleChange } from './index';

type User = components['schemas']['UserResponse'];
type Put = (path: string, body: unknown, opts: { signal: AbortSignal }) => Promise<unknown>;

/** The account supplies the initial language. After that the last local choice wins.
 * A locale PUT returns a whole profile, which might predate a role or setup change.
 * Never replace the session with that snapshot. Shared by Web and Expo. */
export function useAccountLocale(user: User | null, put: Put, version: () => number) {
  const id = user?.id;
  const session = version();
  const initial = useEffectEvent(() => user?.ui_locale);
  const enabled = !!user && !needsAccountSetup(user);
  // Subscribe before the account screen can be used. Waiting for a passive effect
  // can lose the first choice and let the stored locale replace it.
  useLayoutEffect(() => {
    if (!id) return;
    let live = true;
    const current = () => live && version() === session;
    let saved = initial();
    let writing = false;
    const save = async () => {
      if (!enabled || writing || !current()) return;
      const tag = getLocaleTag();
      if (tag === saved) return;
      writing = true;
      try {
        await bounded((signal) => put('/auth/profile', { ui_locale: tag }, { signal }), 20_000);
        saved = tag;
      } catch {
        // Device storage keeps the selection. A later change can retry the sync.
        saved = null;
      } finally {
        writing = false;
        // Coalesce rapid switches, including a return to the original language.
        if (current() && tag !== getLocaleTag()) void save();
      }
    };
    let changed = false;
    const off = onLocaleChange(() => {
      changed = true;
      void save();
    });
    if (saved) void applyLocaleTag(saved, () => current() && !changed).catch(() => {});
    else void save();
    return () => {
      live = false;
      off();
    };
  }, [id, enabled, put, session, version]);
}
