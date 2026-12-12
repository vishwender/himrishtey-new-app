import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { getCurrentMember } from '../api/authApi';
import { setAuthToken, setUnauthorizedHandler } from '../api/client';
import {
  clearSession,
  getSessionToken,
  saveSession,
} from '../services/authStorage';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Bumped on every sign in / sign out so stale async work is ignored.
  const sessionVersion = useRef(0);

  const signOut = useCallback(async () => {
    sessionVersion.current += 1;
    setAuthToken(null);
    setUser(null);
    await clearSession();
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
    () => ({ user, loading, signIn, signOut, refreshUser, updateUser }),
    [user, loading, signIn, signOut, refreshUser, updateUser],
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
