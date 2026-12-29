import { useCallback, useEffect, useEffectEvent, useState } from 'react';

interface Snapshot<T> {
  key: string;
  data?: T;
  error?: unknown;
  loading: boolean;
}

/** Only expose snapshots for the current route/account, including the render before effects run. */
export function useResource<T>(load: (signal: AbortSignal) => Promise<T>, deps: unknown[]) {
  const key = JSON.stringify(deps);
  const [state, setState] = useState<Snapshot<T>>();
  // A mutation can finish on another page. Refresh the current inputs,
  // never the closure of a screen or account the caller has since left.
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion(n => n + 1), []);
  const loader = useEffectEvent(load);
  useEffect(() => {
    const controller = new AbortController();
    setState((old) => ({ key, data: old?.key === key ? old.data : undefined, loading: true }));
    loader(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setState({ key, data, loading: false }); },
      (error: unknown) => { if (!controller.signal.aborted) setState({ key, error, loading: false }); },
    );
    return () => controller.abort();
  }, [key, version]);
  const setData = useCallback((data: T) => {
    setState((old) => old?.key === key ? { key, data, loading: false } : old);
  }, [key]);
  const current = state?.key === key ? state : undefined;
  return { data: current?.data, setData, error: current?.error, loading: current?.loading ?? true, reload };
}
