import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  getInitialNotification,
  getMessaging,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
} from '@react-native-firebase/messaging';
import { AppState } from 'react-native';
import notifee, { EventType } from '@notifee/react-native';

import { registerDevice, unregisterDevice } from '../api/devicesApi';
import { navigationRef } from '../navigation/navigationRef';
import {
  forgetDeviceToken,
  getDeviceToken,
  isPushAvailable,
  loadPushEnabled,
  preparePushChannel,
  pushRoute,
  requestPushPermission,
  savePushEnabled,
  showPushNotification,
  subscribePressed,
} from '../services/pushNotifications';
import {
  markUnreadRead,
  saveUnreadMessage,
} from '../services/unreadNotifications';
import { useAuth } from './AuthContext';

const EMPTY = {
  available: false,
  enabled: false,
  setEnabled: () => Promise.resolve(),
};

const PushNotificationContext = createContext(EMPTY);

// setEnabled(true) rejects with this code when Android's notification
// permission is not given (the switch goes back off).
export const PUSH_PERMISSION_DENIED = 'PUSH_PERMISSION_DENIED';
const PUSH_PERMISSION_MESSAGE =
  'Notifications are turned off for this app. Allow them in your phone settings, then turn this on again.';

// Push notifications for the signed-in member (Firebase). With push on
// (Settings, saved per account; on by default) it asks for permission,
// sends this phone's token to the backend (registerDevice) and again when
// Firebase replaces it, and removes it before sign out (addBeforeSignOut)
// or when turned off. Messages arriving while the app is open are shown
// with Notifee and kept for the bell until read (unreadNotifications; in
// the background index.js keeps them); a tapped notification is marked
// read and opens its screen (pushRoute) once
// someone is signed in and navigation is ready. Without Firebase in the
// build (no google-services.json) it does nothing.
export function PushNotificationProvider({ children }) {
  const { user, addBeforeSignOut } = useAuth();
  const memberId = user?.id ?? null;
  const available = useMemo(() => isPushAvailable(), []);
  const [enabled, setEnabledState] = useState(false);
  const token = useRef(null);
  const version = useRef(0);
  // A tapped notification's screen, kept until it can be opened.
  const pending = useRef(null);
  // Notifee notifications already opened (see openNotifee below).
  const openedIds = useRef(new Set());

  const openPending = useCallback(() => {
    const route = pending.current;
    if (!route || memberId == null || !navigationRef.isReady()) {
      return;
    }
    pending.current = null;
    navigationRef.navigate(route.name, route.params);
  }, [memberId]);

  const openFromData = useCallback(
    data => {
      const route = pushRoute(data);
      if (route) {
        pending.current = route;
        openPending();
      }
    },
    [openPending],
  );

  // Registers this phone for the member; quietly does nothing when offline
  // (it tries again on the next sign in or launch). Returns false when
  // Android's notification permission is not given.
  const register = useCallback(async current => {
    try {
      if (!(await requestPushPermission())) {
        return false;
      }
      const next = await getDeviceToken();
      if (!next || current !== version.current) {
        return;
      }
      token.current = next;
      await registerDevice(next);
    } catch {
      // Not registered this time.
    }
  }, []);

  const unregister = useCallback(async () => {
    const current = token.current;
    token.current = null;
    if (!current) {
      return;
    }
    try {
      await unregisterDevice(current);
    } catch {
      // The backend drops tokens Firebase reports as no longer valid.
    }
    try {
      await forgetDeviceToken();
    } catch {
      // Nothing more to do.
    }
  }, []);

  // Each account: load its choice and register when push is on.
  useEffect(() => {
    version.current += 1;
    const current = version.current;
    setEnabledState(false);
    if (!available || memberId == null) {
      return undefined;
    }
    loadPushEnabled(memberId).then(on => {
      if (current !== version.current) {
        return;
      }
      setEnabledState(on);
      if (on) {
        // Without the permission the switch shows off; the saved choice
        // stays on, so it registers once the permission is given.
        register(current).then(allowed => {
          if (allowed === false && current === version.current) {
            setEnabledState(false);
          }
        });
      }
    });
    return () => {
      version.current += 1;
    };
  }, [available, memberId, register]);

  // Firebase may replace the token at any time: send the new one.
  useEffect(() => {
    if (!available || memberId == null || !enabled) {
      return undefined;
    }
    return onTokenRefresh(getMessaging(), next => {
      token.current = next;
      registerDevice(next).catch(() => {});
    });
  }, [available, memberId, enabled]);

  // Remove this phone's token while the session is still valid.
  useEffect(() => {
    if (!available || !addBeforeSignOut) {
      return undefined;
    }
    return addBeforeSignOut(unregister);
  }, [available, addBeforeSignOut, unregister]);

  // Messages and taps.
  useEffect(() => {
    if (!available) {
      return undefined;
    }
    preparePushChannel();
    const messaging = getMessaging();
    // A tapped notification is read: it leaves the bell's list.
    const openMessage = (id, data) => {
      markUnreadRead(id).catch(() => {});
      openFromData(data);
    };
    // A notification Notifee drew can be reported more than once (its
    // press event, the background handler, the one that launched the app):
    // each opens its screen once. Kept across sign ins (openedIds is a ref),
    // as this effect runs again when the member changes.
    const openNotifee = notification => {
      const id = notification?.id;
      if (!id || openedIds.current.has(id)) {
        return;
      }
      openedIds.current.add(id);
      openMessage(id, notification.data);
    };
    const stopMessages = onMessage(messaging, message => {
      saveUnreadMessage(message).catch(() => {});
      showPushNotification(message).catch(() => {});
    });
    const stopOpened = onNotificationOpenedApp(messaging, message =>
      openMessage(message?.messageId, message?.data),
    );
    const stopNotifee = notifee.onForegroundEvent(({ type, detail }) => {
      if (type === EventType.PRESS) {
        openNotifee(detail?.notification);
      }
    });
    // Taps while the app was in the background (index.js hands them on).
    const stopPressed = subscribePressed(openNotifee);
    // The notification that launched the app, or brought it back.
    const checkInitial = () =>
      notifee
        .getInitialNotification()
        .then(initial => initial && openNotifee(initial.notification))
        .catch(() => {});
    checkInitial();
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') {
        checkInitial();
      }
    });
    // Pushes with a `notification` part, which Android shows itself.
    getInitialNotification(messaging)
      .then(message => message && openMessage(message.messageId, message.data))
      .catch(() => {});
    return () => {
      stopMessages();
      stopOpened();
      stopNotifee();
      stopPressed();
      appState.remove();
    };
  }, [available, openFromData]);

  // A notification tapped before sign in or before navigation was ready.
  useEffect(() => {
    if (memberId == null) {
      return undefined;
    }
    openPending();
    const timer = setInterval(() => {
      if (!pending.current || navigationRef.isReady()) {
        openPending();
        clearInterval(timer);
      }
    }, 300);
    return () => clearInterval(timer);
  }, [memberId, openPending]);

  const setEnabled = useCallback(
    async on => {
      if (!available || memberId == null) {
        return;
      }
      setEnabledState(on);
      await savePushEnabled(memberId, on);
      if (on) {
        if ((await register(version.current)) === false) {
          // Turning it on without the permission would show a switch that
          // does nothing: put it back and let Settings explain.
          setEnabledState(false);
          await savePushEnabled(memberId, false);
          const error = new Error(PUSH_PERMISSION_MESSAGE);
          error.code = PUSH_PERMISSION_DENIED;
          throw error;
        }
      } else {
        await unregister();
      }
    },
    [available, memberId, register, unregister],
  );

  const value = useMemo(
    () => (memberId == null ? EMPTY : { available, enabled, setEnabled }),
    [memberId, available, enabled, setEnabled],
  );

  return (
    <PushNotificationContext.Provider value={value}>
      {children}
    </PushNotificationContext.Provider>
  );
}

// {available: Firebase is set up, enabled: push on for this account,
// setEnabled(on)}.
export function usePushNotifications() {
  return useContext(PushNotificationContext);
}
