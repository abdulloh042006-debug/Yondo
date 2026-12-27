import { useEffect, useId, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { t } from '../i18n';
import { disablePush, enablePush, pushState, type PushState } from '../lib/push';

const HINT: Record<PushState, Parameters<typeof t>[0]> = {
  on: 'push.state.on',
  off: 'push.state.off',
  denied: 'push.state.denied',
  unsupported: 'push.state.unsupported',
  'ios-install': 'push.state.iosInstall',
  unavailable: 'push.state.unavailable',
};

/** Settings → Bildirishnomalar: the "Push bildirishnomalar" switch. Permission is requested only on a tap. */
export function PushToggle() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hintId = useId();
  const titleId = useId();
  const changing = useRef(false);
  const revision = useRef(0);

  useEffect(() => {
    let live = true;
    const check = async () => {
      // Returning from browser settings may change permission. A late read must never
      // override a tap, including focus returning from the native permission prompt.
      if (changing.current || document.hidden) return;
      const request = ++revision.current;
      const next = await pushState().catch(() => 'unavailable' as const);
      if (live && request === revision.current) setState(next);
    };
    void check();
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith('yondo.push.')) void check();
    };
    window.addEventListener('storage', sync);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);
    return () => {
      live = false;
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  const on = state === 'on';
  const disabled = busy || state === null || state === 'unsupported' || state === 'ios-install' || state === 'denied';

  const toggle = async () => {
    if (disabled || changing.current) return;
    changing.current = true;
    revision.current++;
    setBusy(true);
    setError(null);
    try {
      setState(on ? await disablePush() : await enablePush());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t('push.error'));
    } finally {
      changing.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="stack push-toggle" style={{ gap: 6 }}>
      <label className="push-control">
        <span className="stack" style={{ gap: 2 }}>
          <b id={titleId}>{t('push.title')}</b>
          <span className="hint" id={hintId} aria-live="polite">
            {state ? t(HINT[state]) : t('common.loading')}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          checked={on}
          aria-checked={on}
          aria-labelledby={titleId}
          aria-busy={busy}
          aria-describedby={hintId}
          disabled={disabled}
          onChange={() => void toggle()}
        />
      </label>
      {error && (
        <p className="hint" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
