jest.mock('react-native-keychain', () => {
  let stored = null;
  return {
    setGenericPassword: jest.fn(async (username, password) => {
      stored = { username, password };
      return true;
    }),
    getGenericPassword: jest.fn(async () => stored || false),
    resetGenericPassword: jest.fn(async () => {
      stored = null;
      return true;
    }),
  };
});

jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// Render icons as plain views: avoids transforming thousands of icon modules.
jest.mock('lucide-react-native', () => {
  const React = require('react');
  const { View } = require('react-native');
  return new Proxy(
    {},
    {
      get: (_, name) => {
        const Icon = props => React.createElement(View, props);
        Icon.displayName = String(name);
        return Icon;
      },
    },
  );
});

// Native photo picker: tests set the resolved value per case.
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(async () => ({ didCancel: true })),
  launchCamera: jest.fn(async () => ({ didCancel: true })),
}));

// Square-crop picker (My Photos): both openers reject as cancelled unless a
// test resolves them with an image ({path, mime, size, width, height}).
jest.mock('react-native-image-crop-picker', () => {
  const cancelled = async () => {
    const error = new Error('User cancelled image selection');
    error.code = 'E_PICKER_CANCELLED';
    throw error;
  };
  const picker = {
    openPicker: jest.fn(cancelled),
    openCamera: jest.fn(cancelled),
    clean: jest.fn(async () => {}),
  };
  return { __esModule: true, default: picker, ...picker };
});

// Native date dialog: open() does nothing; tests pick a date by calling the
// onChange it was given, e.g. open.mock.calls[0][0].onChange({type: 'set'}, date).
jest.mock('@react-native-community/datetimepicker', () => ({
  DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn() },
}));

// Preferences storage (AsyncStorage 3's default, legacy store): in memory.
// Tests can clear it with require(...).default.clear().
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  const storage = {
    getItem: jest.fn(async key => (store.has(key) ? store.get(key) : null)),
    setItem: jest.fn(async (key, value) => {
      store.set(key, String(value));
    }),
    removeItem: jest.fn(async key => {
      store.delete(key);
    }),
    clear: jest.fn(async () => store.clear()),
  };
  return { __esModule: true, default: storage };
});

// Razorpay's payment screen: closed without paying unless a test resolves it
// with {razorpay_payment_id, razorpay_order_id, razorpay_signature}.
jest.mock('react-native-razorpay', () => ({
  __esModule: true,
  default: {
    open: jest.fn(async () => {
      throw { code: 0, description: 'Payment Cancelled' };
    }),
  },
}));

// App version for Settings' About.
jest.mock('react-native-device-info', () => ({
  __esModule: true,
  default: { getVersion: () => '1.0', getBuildNumber: () => '1' },
}));

// Firebase and Notifee (push notifications): not set up by default
// (getApps() is empty); tests can return an app and drive the listeners.
jest.mock('@react-native-firebase/app', () => ({
  getApps: jest.fn(() => []),
}));
// Firebase Analytics (src/services/analytics.js): off while getApps() is
// empty, so nothing is sent unless a test returns an app.
jest.mock('@react-native-firebase/analytics', () => ({
  getAnalytics: jest.fn(() => ({})),
  logEvent: jest.fn(() => Promise.resolve()),
  logScreenView: jest.fn(() => Promise.resolve()),
  setAnalyticsCollectionEnabled: jest.fn(() => Promise.resolve()),
}));
jest.mock('@react-native-firebase/messaging', () => ({
  AuthorizationStatus: {
    NOT_DETERMINED: -1,
    DENIED: 0,
    AUTHORIZED: 1,
    PROVISIONAL: 2,
  },
  getMessaging: jest.fn(() => ({})),
  getToken: jest.fn(async () => 'device-token'),
  deleteToken: jest.fn(async () => {}),
  requestPermission: jest.fn(async () => 1),
  onMessage: jest.fn(() => () => {}),
  onNotificationOpenedApp: jest.fn(() => () => {}),
  onTokenRefresh: jest.fn(() => () => {}),
  getInitialNotification: jest.fn(async () => null),
  setBackgroundMessageHandler: jest.fn(),
}));
jest.mock('@notifee/react-native', () => ({
  __esModule: true,
  default: {
    createChannel: jest.fn(async ({ id }) => id),
    displayNotification: jest.fn(async () => 'notification-id'),
    onForegroundEvent: jest.fn(() => () => {}),
    onBackgroundEvent: jest.fn(),
    getInitialNotification: jest.fn(async () => null),
  },
  AndroidImportance: { HIGH: 4 },
  EventType: { DISMISSED: 0, PRESS: 1 },
}));

// TanStack Query: results reach components at once instead of on a timer,
// so a test's act() sees them.
require('@tanstack/react-query').notifyManager.setScheduler(callback =>
  callback(),
);

// No test may reach a server (the live one has real members): a request no
// test has faked fails at once, as it does on a phone without internet.
// The app only makes requests with axios, whose clients copy this default.
const { default: axios, AxiosError } = require('axios');
axios.defaults.adapter = async config => {
  throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
};
