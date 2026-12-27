import { useCallback, useEffect, useRef, useState } from 'react';

interface Snapshot<T> {
  key: string;
  data?: T;
  error?: unknown;
  loading: boolean;
}

/** Only expose snapshots for the current route/account, including the render before effects run. */
export function useResource<T>(load: () => Promise<T>, deps: unknown[]) {
  const key = JSON.stringify(deps);
  const [state, setState] = useState<Snapshot<T>>();
  const run = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const loader = useCallback(load, deps);
  const reload = useCallback(() => {
    const id = ++run.current;
    setState((old) => ({ key, data: old?.key === key ? old.data : undefined, loading: true }));
    loader().then(
      (data) => { if (id === run.current) setState({ key, data, loading: false }); },
      (error: unknown) => { if (id === run.current) setState({ key, error, loading: false }); },
    );
  }, [key, loader]);
  useEffect(() => {
    reload();
    return () => { run.current++; };
  }, [reload]);
  const setData = useCallback((data: T) => {
    setState((old) => old?.key === key ? { key, data, loading: false } : old);
  }, [key]);
  const current = state?.key === key ? state : undefined;
  return { data: current?.data, setData, error: current?.error, loading: current?.loading ?? true, reload };
}
