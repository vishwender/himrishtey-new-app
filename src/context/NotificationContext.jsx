import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';

import { getCurrentMember } from '../api/authApi';
import { getWallet } from '../api/walletApi';
import {
  DEFAULT_REMINDER_PREFS,
  filterReminders,
  loadReminderPrefs,
  saveReminderPrefs,
} from '../services/reminderPrefs';
import { buildReminders, walletBalance } from '../services/reminders';
import { useAuth } from './AuthContext';

const noop = () => {};
const EMPTY = {
  items: [],
  unreadCount: 0,
  loading: false,
  errors: [],
  walletBalance: null,
  refresh: () => Promise.resolve(),
  markRead: noop,
  markAllRead: noop,
  prefs: DEFAULT_REMINDER_PREFS,
  setReminderEnabled: noop,
};

const NotificationContext = createContext(EMPTY);

const initialState = memberId => ({
  wallet: null,
  member: null,
  loading: memberId != null,
  errors: [],
  read: [],
});

// Reminders for the signed-in member (see services/reminders.js): checks
// the wallet and reads the profile (getCurrentMember; read only, it never
// replaces the session's `user`) on sign in, when the app comes back to
// the foreground, and on refresh(). A failed check keeps the last good
// result and adds an error. Read state is kept in memory per account.
// Reminders the member turned off in Settings (reminderPrefs, saved on the
// phone per account) are left out of `items` and the unread count.
// Everything resets when the account changes (version drops late results);
// signed out, it provides nothing.
export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const memberId = user?.id ?? null;
  const [state, setState] = useState(() => initialState(memberId));
  const version = useRef(0);
  const pending = useRef(null);
  const [prefs, setPrefs] = useState(DEFAULT_REMINDER_PREFS);
  // Mirrors prefs so a change builds on the latest value.
  const prefsRef = useRef(DEFAULT_REMINDER_PREFS);

  // Loads this account's reminder choices; a late result for an earlier
  // account is dropped.
  useEffect(() => {
    prefsRef.current = DEFAULT_REMINDER_PREFS;
    setPrefs(DEFAULT_REMINDER_PREFS);
    if (memberId == null) {
      return undefined;
    }
    let current = true;
    loadReminderPrefs(memberId).then(loaded => {
      if (current) {
        prefsRef.current = loaded;
        setPrefs(loaded);
      }
    });
    return () => {
      current = false;
    };
  }, [memberId]);

  // Turns one reminder on or off and saves it. Returns the save, which
  // rejects if the phone could not store it (the switch still changes).
  const setReminderEnabled = useCallback(
    (key, enabled) => {
      if (memberId == null || !(key in DEFAULT_REMINDER_PREFS)) {
        return Promise.resolve();
      }
      const next = { ...prefsRef.current, [key]: Boolean(enabled) };
      prefsRef.current = next;
      setPrefs(next);
      return saveReminderPrefs(memberId, next);
    },
    [memberId],
  );

  const refresh = useCallback(() => {
    if (memberId == null) {
      return Promise.resolve();
    }
    if (pending.current) {
      return pending.current;
    }
    const current = version.current;
    setState(previous => ({ ...previous, loading: true }));
    const task = (async () => {
      const [walletResult, memberResult] = await Promise.allSettled([
        getWallet(),
        getCurrentMember(),
      ]);
      if (current !== version.current) {
        return;
      }
      const wallet =
        walletResult.status === 'fulfilled'
          ? walletBalance(walletResult.value, memberId)
          : null;
      const member =
        memberResult.status === 'fulfilled' &&
        String(memberResult.value?.id) === String(memberId)
          ? memberResult.value
          : null;
      setState(previous => {
        const next = {
          wallet: wallet || previous.wallet,
          member: member || previous.member,
        };
        const items = buildReminders(next.wallet, next.member);
        return {
          ...next,
          loading: false,
          errors: [
            ...(wallet ? [] : ['Unable to check your wallet balance.']),
            ...(member ? [] : ['Unable to check your membership expiry.']),
          ],
          read: previous.read.filter(id => items.some(item => item.id === id)),
        };
      });
    })().finally(() => {
      if (pending.current === task) {
        pending.current = null;
      }
    });
    pending.current = task;
    return task;
  }, [memberId]);

  useEffect(() => {
    version.current += 1;
    pending.current = null;
    setState(initialState(memberId));
    if (memberId == null) {
      return undefined;
    }
    refresh();
    const subscription = AppState.addEventListener('change', status => {
      if (status === 'active') {
        refresh();
      }
    });
    return () => {
      subscription.remove();
      version.current += 1;
      pending.current = null;
    };
  }, [memberId, refresh]);

  const markRead = useCallback(id => {
    setState(previous =>
      previous.read.includes(id)
        ? previous
        : { ...previous, read: [...previous.read, id] },
    );
  }, []);

  // Until the first check finishes, the profile already in `user` is used.
  const member = state.member || user;
  const value = useMemo(() => {
    if (memberId == null) {
      return EMPTY;
    }
    const items = filterReminders(
      buildReminders(state.wallet, member),
      prefs,
    ).map(item => ({
      ...item,
      read: state.read.includes(item.id),
    }));
    return {
      items,
      unreadCount: items.filter(item => !item.read).length,
      loading: state.loading,
      errors: state.errors,
      // Last good balance (₹) from the checks, or null; for the header menu.
      walletBalance: state.wallet?.balance ?? null,
      refresh,
      markRead,
      markAllRead: () => items.forEach(item => markRead(item.id)),
      // {lowWallet, membershipExpiry}: which reminders are on.
      prefs,
      setReminderEnabled,
    };
  }, [memberId, state, member, refresh, markRead, prefs, setReminderEnabled]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
