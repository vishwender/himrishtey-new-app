import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { getCurrentMember, logout } from '../api/authApi';
import {
  hasToken,
  setAuthToken,
  setUnauthorizedHandler,
} from '../api/client';
import {
  clearSession,
  getSessionToken,
  saveSession,
} from '../services/authStorage';

const AuthContext = createContext(null);

// How long sign out waits for its before-sign-out work (e.g. removing this
// phone's push token from the backend), and then for the server to revoke
// the token, before going ahead anyway.
const BEFORE_SIGN_OUT_TIMEOUT_MS = 3000;

// Waits for `work` (whose failures are ignored), but at most `ms`.
async function waitAtMost(work, ms) {
  let timer;
  await Promise.race([
    Promise.resolve(work).catch(() => {}),
    new Promise(resolve => {
      timer = setTimeout(resolve, ms);
    }),
  ]);
  clearTimeout(timer);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Bumped on every sign in / sign out so stale async work is ignored.
  const sessionVersion = useRef(0);

  // Work to run while the session is still valid, just before signing out
  // (addBeforeSignOut). Failures and slow work never block sign out.
  const beforeSignOut = useRef(new Set());
  const signingOut = useRef(false);

  const addBeforeSignOut = useCallback(task => {
    beforeSignOut.current.add(task);
    return () => beforeSignOut.current.delete(task);
  }, []);

  const signOut = useCallback(async () => {
    // A 401 from the before-sign-out work calls signOut again: ignore it.
    if (signingOut.current) {
      return;
    }
    signingOut.current = true;
    try {
      const tasks = [...beforeSignOut.current].map(task =>
        Promise.resolve()
          .then(task)
          .catch(() => {}),
      );
      if (tasks.length) {
        await waitAtMost(Promise.all(tasks), BEFORE_SIGN_OUT_TIMEOUT_MS);
      }
      // Revoke the token on the server last, as the work above still uses
      // it. Offline or already expired, the phone signs out anyway. Skipped
      // when there is no session (a 401 sign out still tries: harmless).
      if (hasToken()) {
        await waitAtMost(logout(), BEFORE_SIGN_OUT_TIMEOUT_MS);
      }
      sessionVersion.current += 1;
      setAuthToken(null);
      setUser(null);
      await clearSession();
    } finally {
      signingOut.current = false;
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      signOut();
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  useEffect(() => {
    let mounted = true;
    const version = sessionVersion.current;

    async function restoreSession() {
      try {
        const token = await getSessionToken();
        if (!token) {
          return;
        }
        setAuthToken(token);
        const member = await getCurrentMember();
        if (mounted && version === sessionVersion.current) {
          setUser(member);
        }
      } catch (error) {
        // 401 is handled by the client (signs out). On network errors the
        // token is kept so the next launch can retry.
        setAuthToken(null);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    restoreSession();
    return () => {
      mounted = false;
    };
  }, []);

  const signIn = useCallback(async (token, member) => {
    const version = ++sessionVersion.current;
    setAuthToken(token);
    try {
      await saveSession(token, member?.id);
    } catch (error) {
      setAuthToken(null);
      throw error;
    }
    // The login response only carries a member summary; load the full
    // profile so `user` has the same shape as after a session restore.
    let fullMember = member;
    try {
      fullMember = await getCurrentMember();
    } catch (error) {
      // Keep the summary; refreshUser() can retry. A 401 here signs out
      // through the client's handler, which bumps sessionVersion.
    }
    if (version === sessionVersion.current) {
      setUser(fullMember);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const version = sessionVersion.current;
    const member = await getCurrentMember();
    if (version === sessionVersion.current) {
      setUser(member);
    }
    return member;
  }, []);

  // Takes the updated profile a save returned (the profile forms get the
  // same full `member` as getCurrentMember), so the header, the Discover
  // subtitle and others show the change without another request. Ignored
  // unless it is the signed-in member's.
  const updateUser = useCallback(member => {
    if (!member || member.id === undefined || member.id === null) {
      return;
    }
    setUser(current =>
      current && String(current.id) === String(member.id) ? member : current,
    );
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      signIn,
      signOut,
      refreshUser,
      updateUser,
      addBeforeSignOut,
    }),
    [user, loading, signIn, signOut, refreshUser, updateUser, addBeforeSignOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return context;
}
