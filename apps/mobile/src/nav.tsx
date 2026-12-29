import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BackHandler, Platform } from 'react-native';

/**
 * A small stack per tab is all the app needs; no navigation library (fewer native dependencies).
 * The tabs are the web app's bottom dock (apps/web/src/ui/Layout.tsx): signed in = Kashf · Sevimlilar · Bronlar ·
 * Profil; signed out = Kashf · Kirish. Settings is not a tab: it opens from Profil (and from Kirish); Notifications
 * and Help open from Settings (owner, 2026-11-14).
 */
export type Route =
  | { name: 'discover' }
  | { name: 'profile'; id: string }
  | { name: 'favorites' }
  | { name: 'bookings'; offset?: number }
  | { name: 'booking'; id: string }
  | { name: 'account' }
  | { name: 'settings' }
  | { name: 'notifications'; offset?: number }
  | { name: 'help' }
  | { name: 'login'; then?: Route; mode?: 'password' | 'code' | 'reset'; notice?: string }
export type Tab = 'discover' | 'favorites' | 'bookings' | 'account' | 'login';

interface NavApi {
  tab: Tab;
  route: Route;
  canGoBack: boolean;
  push: (route: Route) => void;
  back: () => void;
  setOffset: (offset: number) => void;
  switchTab: (tab: Tab) => void;
  /** Back to the tab roots on the Kashf tab (after sign-in/out, so no screen of another account stays open). */
  /** Back to the roots of every tab; `tab` picks the open tab (default Kashf). */
  reset: (tab?: Tab) => void;
}
const Ctx = createContext<NavApi | null>(null);
const ROOT: Record<Tab, Route> = {
  discover: { name: 'discover' },
  favorites: { name: 'favorites' },
  bookings: { name: 'bookings' },
  account: { name: 'account' },
  login: { name: 'login' },
};
const roots = (): Record<Tab, Route[]> => ({
  discover: [ROOT.discover],
  favorites: [ROOT.favorites],
  bookings: [ROOT.bookings],
  account: [ROOT.account],
  login: [ROOT.login],
});
interface State {
  tab: Tab;
  stacks: Record<Tab, Route[]>;
}

export function NavProvider({ children }: { children: ReactNode }) {
  // One state object, so `reset()` followed by `push()` in the same tick lands on the new tab's stack.
  const [s, setS] = useState<State>(() => ({ tab: 'discover', stacks: roots() }));
  const reset = useCallback((tab: Tab = 'discover') => setS({ tab, stacks: roots() }), []);
  const push = useCallback((route: Route) => {
    setS((p) => ({ ...p, stacks: { ...p.stacks, [p.tab]: [...p.stacks[p.tab], route] } }));
  }, []);
  const back = useCallback(() => setS((p) => {
    const stack = p.stacks[p.tab];
    return stack.length > 1 ? { ...p, stacks: { ...p.stacks, [p.tab]: stack.slice(0, -1) } } : p;
  }), []);
  const canGoBack = s.stacks[s.tab].length > 1;
  useEffect(() => {
    if (Platform.OS !== 'android' || !canGoBack) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => listener.remove();
  }, [back, canGoBack]);
  const value = useMemo<NavApi>(() => {
    const stack = s.stacks[s.tab];
    return {
      tab: s.tab,
      route: stack[stack.length - 1],
      canGoBack,
      push,
      back,
      // Keep the list position in its stack entry when opening a detail.
      setOffset: (offset) => setS((p) => {
        const routes = p.stacks[p.tab];
        const route = routes[routes.length - 1];
        if (route.name !== 'bookings' && route.name !== 'notifications') return p;
        return { ...p, stacks: { ...p.stacks, [p.tab]: [...routes.slice(0, -1), { ...route, offset }] } };
      }),
      switchTab: (next) =>
        setS((p) => ({
          tab: next,
          // Tapping the active tab again goes back to its root, as on the web dock.
          stacks: next === p.tab ? { ...p.stacks, [next]: [ROOT[next]] } : p.stacks,
        })),
      reset,
    };
  }, [s, reset, push, back, canGoBack]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNav(): NavApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useNav must be used inside NavProvider');
  return ctx;
}
