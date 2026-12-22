import { getApps } from '@react-native-firebase/app';
import {
  logEvent as firebaseLogEvent,
  logScreenView,
  setAnalyticsCollectionEnabled,
} from '@react-native-firebase/analytics';

import {
  isAnalyticsEnabled,
  logEvent,
  logScreen,
  startAnalytics,
} from '../src/services/analytics';

// Jest runs with __DEV__ true, as debug builds do.
beforeEach(() => {
  jest.clearAllMocks();
  getApps.mockReturnValue([]);
});

test('only a release build with Firebase set up sends analytics', () => {
  expect(isAnalyticsEnabled(false)).toBe(false);
  getApps.mockReturnValue([{ name: '[DEFAULT]' }]);
  expect(isAnalyticsEnabled(false)).toBe(true);
  expect(isAnalyticsEnabled(true)).toBe(false);
  getApps.mockImplementation(() => {
    throw new Error('not set up');
  });
  expect(isAnalyticsEnabled(false)).toBe(false);
});

test('debug builds send nothing, even with Firebase set up', async () => {
  getApps.mockReturnValue([{ name: '[DEFAULT]' }]);
  await startAnalytics();
  await logScreen('Discover');
  await logEvent('login', { method: 'otp' });
  expect(setAnalyticsCollectionEnabled).not.toHaveBeenCalled();
  expect(logScreenView).not.toHaveBeenCalled();
  expect(firebaseLogEvent).not.toHaveBeenCalled();
});

describe('in a release build', () => {
  const dev = global.__DEV__;
  beforeEach(() => {
    global.__DEV__ = false;
  });
  afterEach(() => {
    global.__DEV__ = dev;
  });

  test('nothing is sent without Firebase set up', async () => {
    await startAnalytics();
    await logEvent('login');
    expect(setAnalyticsCollectionEnabled).not.toHaveBeenCalled();
    expect(firebaseLogEvent).not.toHaveBeenCalled();
  });

  test('turns collection on and logs screens and events', async () => {
    getApps.mockReturnValue([{ name: '[DEFAULT]' }]);
    await startAnalytics();
    expect(setAnalyticsCollectionEnabled).toHaveBeenCalledWith({}, true);
    await logScreen('Wallet');
    expect(logScreenView).toHaveBeenCalledWith(
      {},
      { screen_name: 'Wallet', screen_class: 'Wallet' },
    );
    await logEvent('search', { mode: 'quick' });
    expect(firebaseLogEvent).toHaveBeenCalledWith({}, 'search', {
      mode: 'quick',
    });
  });

  test('a failure never reaches the screen', async () => {
    getApps.mockReturnValue([{ name: '[DEFAULT]' }]);
    firebaseLogEvent.mockRejectedValueOnce(new Error('native failure'));
    await expect(logEvent('purchase')).resolves.toBeUndefined();
  });
});
