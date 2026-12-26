import { useEffect, useState } from 'react';
import { ApiError, api, type Data, type User } from '../../api/client';
import { useAction } from '../../hooks/requests';
import type { AuthRequest } from './AuthDialog';

const getUser = (signal?: AbortSignal) => api<Data<User>>('/auth/me', { signal }).then(({ data }) => data);

export function useSession() {
  const [user, setUser] = useState<User | null>();
  const [sessionError, setSessionError] = useState<unknown>();
  const [expired, setExpired] = useState(false);
  const [auth, setAuth] = useState<AuthRequest | null>(() => location.pathname.startsWith('/reset-password/') ? { mode: 'reset' } : null);
  const logout = useAction();

  useEffect(() => {
    const controller = new AbortController();
    getUser(controller.signal).then(
      (account) => { if (!controller.signal.aborted) setUser(account); },
      (error) => {
        if (controller.signal.aborted) return;
        setUser(null);
        if (!(error instanceof ApiError && error.status === 401)) setSessionError(error);
      },
    );

    function sessionExpired() {
      setUser(null);
      setAuth({ mode: 'login' });
      setExpired(true);
    }
    window.addEventListener('wasiok:session-expired', sessionExpired);
    return () => {
      controller.abort();
      window.removeEventListener('wasiok:session-expired', sessionExpired);
    };
  }, []);

  async function refresh() {
    try {
      setUser(await getUser());
      setSessionError(undefined);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) setUser(null);
      throw error;
    }
  }

  function signedIn(account: User) {
    setUser(account);
    setSessionError(undefined);
    setExpired(false);
    setAuth(null);
    auth?.after?.(account);
  }

  function signOut(after: () => void) {
    void logout.run(async () => {
      await api('/auth/logout', { method: 'POST' });
      setUser(null);
      after();
    });
  }

  function needSession(next: (account: User) => void) {
    if (user) next(user);
    else setAuth({ mode: 'login', after: next });
  }

  return { user, sessionError, expired, auth, setAuth, refresh, signedIn, signOut, needSession, logout };
}
