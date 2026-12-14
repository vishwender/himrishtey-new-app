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

// App version for Settings' About.
jest.mock('react-native-device-info', () => ({
  __esModule: true,
  default: { getVersion: () => '1.0', getBuildNumber: () => '1' },
}));
