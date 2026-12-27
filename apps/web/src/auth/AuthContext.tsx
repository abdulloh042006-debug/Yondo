import { bounded } from '../lib/session';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError, onSessionExpired, tokens, type Schemas } from '../api/client';
import { forgetPushDevice } from '../lib/push';
import { applyLocaleTag, getLocaleTag, onLocaleChange } from '../i18n';
import { acceptLegal } from '../legal/consent';

export type User = Schemas['UserResponse'];
type State = { status: 'loading' } | { status: 'anon' } | { status: 'unavailable'; error: ApiError } | { status: 'authed'; user: User };

interface AuthApi {
  state: State;
  user: User | null;
  /** UI convenience only; every privileged endpoint re-checks the role on the server. */
  isAdmin: boolean;
  isCompanion: boolean;
  requestCode: (phone: string) => Promise<Schemas['OtpRequestResponse']>;
  /** `acceptLegal`: the user ticked the consent box; it is recorded right after the session starts. */
  verify: (phone: string, code: string, opts?: { acceptLegal?: boolean }) => Promise<void>;
  /** `login` = username or phone number (docs/login-password.md). */
  passwordLogin: (login: string, password: string) => Promise<void>;
  /** Forgotten password: a code from /auth/otp/request + the new password; signs out every old session. */
  resetPassword: (phone: string, code: string, newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  reload: () => Promise<void>;
}

const Ctx = createContext<AuthApi | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(tokens.has() ? { status: 'loading' } : { status: 'anon' });

  /** Resolve the current session into a State without touching React state. */
  const resolve = useCallback(async (): Promise<State> => {
    try {
      const user = await bounded((signal) => api.get<User>('/auth/me', { signal }), 20_000);
      return { status: 'authed', user };
    } catch (e) {
      if (!tokens.has()) return { status: 'anon' };
      return { status: 'unavailable', error: e instanceof ApiError ? e : new ApiError(0, 'network_error') };
    }
  }, []);
  const reload = useCallback(async () => {
    const id = tokens.version();
    const next = await resolve();
    if (id === tokens.version()) setState(next);
  }, [resolve]);
  useEffect(() => {
    let live = true;
    const id = tokens.version();
    if (tokens.has()) void resolve().then((next) => {
      if (live && id === tokens.version()) setState(next);
    });
    const off = onSessionExpired(() => {
      void forgetPushDevice(true);
      setState({ status: 'anon' });
    });
    return () => {
      live = false;
      off();
    };
  }, [resolve]);

  // Interface language follows the account across devices (users.ui_locale), without overriding the device
  // when the account has none yet: then the device's choice is saved to the account.
  const authedUser = state.status === 'authed' ? state.user : null;
  useEffect(() => {
    if (!authedUser) return;
    const save = () => {
      const tag = getLocaleTag();
      if (tag === authedUser.ui_locale) return;
      api
        .put<User>('/auth/profile', { ui_locale: tag })
        .then((user) => setState((s) => (s.status === 'authed' && s.user.id === user.id ? { status: 'authed', user } : s)))
        .catch(() => {
          /* not critical: the choice is still stored on this device */
        });
    };
    if (authedUser.ui_locale && authedUser.ui_locale !== getLocaleTag()) {
      applyLocaleTag(authedUser.ui_locale).catch(() => {
        /* language chunk unavailable: keep the current language */
      });
    } else if (!authedUser.ui_locale) {
      save();
    }
    return onLocaleChange(save);
  }, [authedUser]);

  const value = useMemo<AuthApi>(() => {
    const user = state.status === 'authed' ? state.user : null;
    return {
      state,
      user,
      isAdmin: !!user?.roles.includes('admin'),
      isCompanion: !!user?.roles.includes('companion'),
      requestCode: (phone) =>
        api.post<Schemas['OtpRequestResponse']>('/auth/otp/request', { phone_number: phone }, { anonymous: true }),
      verify: async (phone, code, opts) => {
        const pair = await api.post<Schemas['TokenResponse']>(
          '/auth/otp/verify',
          { phone_number: phone, code },
          { anonymous: true },
        );
        tokens.set(pair);
        if (opts?.acceptLegal) {
          await acceptLegal().catch(() => {
            /* the consent gate asks again if this did not land */
          });
        }
        await reload();
      },
      passwordLogin: async (login, password) => {
        tokens.set(await api.post<Schemas['TokenResponse']>('/auth/password/login', { login, password }, { anonymous: true }));
        await reload();
      },
      resetPassword: async (phone, code, newPassword) => {
        tokens.set(
          await api.post<Schemas['TokenResponse']>(
            '/auth/password/reset',
            { phone_number: phone, code, new_password: newPassword },
            { anonymous: true },
          ),
        );
        await reload();
      },
      logout: async () => {
        const id = tokens.version();
        // Best effort, with a finite wait even if service workers or the origin stall.
        await bounded(() => forgetPushDevice(), 3000).catch(() => {});
        if (id !== tokens.version()) return;
        await bounded((signal) => api.post('/auth/logout', undefined, { signal }), 4000).catch(() => {});
        if (id !== tokens.version()) return;
        await tokens.clear();
        setState({ status: 'anon' });
      },
      reload,
    };
  }, [state, reload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthApi {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
