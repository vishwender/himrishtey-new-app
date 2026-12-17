import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { getApps } from '@react-native-firebase/app';
import {
  deleteToken,
  getToken,
  onNotificationOpenedApp,
  onTokenRefresh,
} from '@react-native-firebase/messaging';

import { registerDevice, unregisterDevice } from '../src/api/devicesApi';
import {
  PushNotificationProvider,
  usePushNotifications,
} from '../src/context/PushNotificationContext';
import { navigationRef } from '../src/navigation/navigationRef';
import * as pushNotifications from '../src/services/pushNotifications';

const { savePushEnabled } = pushNotifications;

jest.mock('../src/api/devicesApi', () => ({
  registerDevice: jest.fn(),
  unregisterDevice: jest.fn(),
}));
jest.mock('../src/navigation/navigationRef', () => ({
  navigationRef: { isReady: jest.fn(() => true), navigate: jest.fn() },
}));

let mockBeforeSignOut = [];
const mockAuth = { user: { id: 5 } };
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    ...mockAuth,
    addBeforeSignOut: task => {
      mockBeforeSignOut.push(task);
      return () => {
        mockBeforeSignOut = mockBeforeSignOut.filter(t => t !== task);
      };
    },
  }),
}));

const { act } = ReactTestRenderer;

let push;
function Probe() {
  push = usePushNotifications();
  return null;
}

let mounted;
beforeEach(async () => {
  jest.clearAllMocks();
  mockBeforeSignOut = [];
  mockAuth.user = { id: 5 };
  getApps.mockReturnValue([{ name: '[DEFAULT]' }]);
  registerDevice.mockResolvedValue();
  unregisterDevice.mockResolvedValue();
  await require('@react-native-async-storage/async-storage').default.clear();
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
  getApps.mockReturnValue([]);
});

async function render() {
  await act(async () => {
    mounted = ReactTestRenderer.create(
      <PushNotificationProvider>
        <Probe />
      </PushNotificationProvider>,
    );
  });
}

test('registers this phone after sign in, and again when the token changes', async () => {
  await render();
  expect(push).toMatchObject({ available: true, enabled: true });
  expect(getToken).toHaveBeenCalled();
  expect(registerDevice).toHaveBeenCalledWith('device-token');

  const refresh = onTokenRefresh.mock.calls.at(-1)[1];
  await act(async () => refresh('new-token'));
  expect(registerDevice).toHaveBeenLastCalledWith('new-token');
});

test('removes the token before sign out', async () => {
  await render();
  expect(mockBeforeSignOut).toHaveLength(1);
  await act(async () => mockBeforeSignOut[0]());
  expect(unregisterDevice).toHaveBeenCalledWith('device-token');
  expect(deleteToken).toHaveBeenCalled();
});

test('turned off: not registered; the switch turns it back on', async () => {
  await savePushEnabled(5, false);
  await render();
  expect(push.enabled).toBe(false);
  expect(registerDevice).not.toHaveBeenCalled();

  await act(async () => push.setEnabled(true));
  expect(push.enabled).toBe(true);
  expect(registerDevice).toHaveBeenCalledWith('device-token');

  await act(async () => push.setEnabled(false));
  expect(unregisterDevice).toHaveBeenCalledWith('device-token');
});

test('a tapped notification opens its screen', async () => {
  await render();
  const opened = onNotificationOpenedApp.mock.calls.at(-1)[1];
  act(() => opened({ data: { type: 'interest_received' } }));
  expect(navigationRef.navigate).toHaveBeenCalledWith('ActivityInterests', {
    direction: 'received',
  });
});

test('without Firebase set up it does nothing', async () => {
  const prepare = jest.spyOn(pushNotifications, 'preparePushChannel');
  getApps.mockReturnValue([]);
  await render();
  expect(push.available).toBe(false);
  expect(prepare).not.toHaveBeenCalled();
  expect(getToken).not.toHaveBeenCalled();
  expect(registerDevice).not.toHaveBeenCalled();
  prepare.mockRestore();
});

test('signed out it provides nothing, but prepares the channel', async () => {
  const prepare = jest.spyOn(pushNotifications, 'preparePushChannel');
  mockAuth.user = null;
  await render();
  expect(prepare).toHaveBeenCalledTimes(1);
  prepare.mockRestore();
  expect(push).toEqual(
    expect.objectContaining({ available: false, enabled: false }),
  );
  expect(registerDevice).not.toHaveBeenCalled();
});
