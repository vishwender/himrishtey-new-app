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
import { pushIcon } from '../services/pushNotifications';
import { buildReminders, walletBalance } from '../services/reminders';
import {
  clearUnread,
  loadUnread,
  markUnreadRead,
  subscribeUnread,
} from '../services/unreadNotifications';
import { useAuth } from './AuthContext';

const noop = () => {};
const EMPTY = {
  items: [],
  unreadCount: 0,
  loading: false,
  ready: false,
  errors: [],
  walletBalance: null,
  refresh: () => Promise.resolve(),
  markRead: noop,
  markAllRead: noop,
  prefs: DEFAULT_REMINDER_PREFS,
  setReminderEnabled: noop,
};

const NotificationContext = createContext(EMPTY);

// A saved push as a bell item: `push` holds its type and profile ID for
// pushRoute, `icon` its card's icon name, `receivedAt` when it arrived. Unread until removed.
const PUSH_PREFIX = 'push:';
const pushItem = entry => ({
  id: `${PUSH_PREFIX}${entry.id}`,
  title: entry.title,
  message: entry.body,
  receivedAt: entry.receivedAt,
  push: { type: entry.type, profile_id: entry.profileId },
  icon: pushIcon(entry.type),
  read: false,
});

const initialState = memberId => ({
  wallet: null,
  member: null,
  loading: memberId != null,
  // The member whose first check has finished (see `ready`).
  checkedFor: null,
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
// Push notifications not read yet (services/unreadNotifications, kept on
// the phone) follow the reminders, newest first; reading one removes it,
// and the list is cleared before sign out.
// Everything resets when the account changes (version drops late results);
// signed out, it provides nothing.
export function NotificationProvider({ children }) {
  const { user, addBeforeSignOut } = useAuth();
  const memberId = user?.id ?? null;
  const [state, setState] = useState(() => initialState(memberId));
  const version = useRef(0);
  const pending = useRef(null);
  const [prefs, setPrefs] = useState(DEFAULT_REMINDER_PREFS);
  // Mirrors prefs so a change builds on the latest value.
  const prefsRef = useRef(DEFAULT_REMINDER_PREFS);
  const [pushes, setPushes] = useState([]);
  // The member whose saved pushes / reminder choices have loaded.
  const [pushesFor, setPushesFor] = useState(null);
  const [prefsFor, setPrefsFor] = useState(null);

  // Unread pushes: read from the phone when signed in and on return to the
  // foreground (the background handler may have added some), and kept in
  // step with every change made while the app runs.
  useEffect(() => {
    setPushes([]);
    if (memberId == null) {
      return undefined;
    }
    let current = true;
    const reload = () =>
      loadUnread()
        .then(list => {
          if (current) {
            setPushes(list);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (current) {
            setPushesFor(memberId);
          }
        });
    reload();
    const stop = subscribeUnread(list => {
      if (current) {
        setPushes(list);
      }
    });
    const subscription = AppState.addEventListener('change', status => {
      if (status === 'active') {
        reload();
      }
    });
    return () => {
      current = false;
      stop();
      subscription.remove();
    };
  }, [memberId]);

  // Another account must not see them.
  useEffect(
    () => addBeforeSignOut?.(() => clearUnread()),
    [addBeforeSignOut],
  );

  // Loads this account's reminder choices; a late result for an earlier
  // account is dropped.
  useEffect(() => {
    prefsRef.current = DEFAULT_REMINDER_PREFS;
    setPrefs(DEFAULT_REMINDER_PREFS);
    if (memberId == null) {
      return undefined;
    }
    let current = true;
    loadReminderPrefs(memberId)
      .then(loaded => {
        if (current) {
          prefsRef.current = loaded;
          setPrefs(loaded);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (current) {
          setPrefsFor(memberId);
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
          checkedFor: memberId,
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
    if (String(id).startsWith(PUSH_PREFIX)) {
      const key = String(id).slice(PUSH_PREFIX.length);
      setPushes(previous => previous.filter(item => item.id !== key));
      markUnreadRead(key).catch(() => {});
      return;
    }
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
    const reminders = filterReminders(
      buildReminders(state.wallet, member),
      prefs,
    ).map(item => ({
      ...item,
      read: state.read.includes(item.id),
    }));
    const items = [...reminders, ...pushes.map(pushItem)];
    return {
      items,
      unreadCount: items.filter(item => !item.read).length,
      loading: state.loading,
      // True once this account's first check, its saved pushes and its
      // reminder choices have all loaded, so unreadCount is complete (e.g.
      // for the bell's ring at launch). Keyed by member, so a render from
      // before the account's state was reset never counts.
      ready:
        state.checkedFor === memberId &&
        pushesFor === memberId &&
        prefsFor === memberId,
      errors: state.errors,
      // Last good balance (₹) from the checks, or null; for the header menu.
      walletBalance: state.wallet?.balance ?? null,
      refresh,
      markRead,
      markAllRead: () => {
        reminders.forEach(item => markRead(item.id));
        setPushes([]);
        clearUnread().catch(() => {});
      },
      // {lowWallet, membershipExpiry}: which reminders are on.
      prefs,
      setReminderEnabled,
    };
  }, [
    memberId,
    state,
    member,
    pushes,
    pushesFor,
    prefsFor,
    refresh,
    markRead,
    prefs,
    setReminderEnabled,
  ]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
