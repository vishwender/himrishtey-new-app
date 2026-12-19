import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { getApps } from '@react-native-firebase/app';
import {
  deleteToken,
  getToken,
  requestPermission,
  onMessage,
  onNotificationOpenedApp,
  onTokenRefresh,
} from '@react-native-firebase/messaging';
import { AppState } from 'react-native';
import notifee, { EventType } from '@notifee/react-native';

import { registerDevice, unregisterDevice } from '../src/api/devicesApi';
import {
  PUSH_PERMISSION_DENIED,
  PushNotificationProvider,
  usePushNotifications,
} from '../src/context/PushNotificationContext';
import { navigationRef } from '../src/navigation/navigationRef';
import * as pushNotifications from '../src/services/pushNotifications';
import { loadUnread } from '../src/services/unreadNotifications';

const { loadPushEnabled, savePushEnabled } = pushNotifications;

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

test('turning it on without the permission puts the switch back off', async () => {
  await savePushEnabled(5, false);
  await render();
  requestPermission.mockResolvedValueOnce(0);

  let error;
  await act(async () => {
    await push.setEnabled(true).catch(err => {
      error = err;
    });
  });
  expect(error?.code).toBe(PUSH_PERMISSION_DENIED);
  expect(push.enabled).toBe(false);
  expect(await loadPushEnabled(5)).toBe(false);
  expect(registerDevice).not.toHaveBeenCalled();
});

test('saved on but the permission was taken away: the switch shows off', async () => {
  requestPermission.mockResolvedValueOnce(0);
  await render();
  expect(push.enabled).toBe(false);
  expect(await loadPushEnabled(5)).toBe(true);
  expect(registerDevice).not.toHaveBeenCalled();
});

test('a tapped notification opens its screen', async () => {
  await render();
  const opened = onNotificationOpenedApp.mock.calls.at(-1)[1];
  act(() => opened({ data: { type: 'interest_received' } }));
  expect(navigationRef.navigate).toHaveBeenCalledWith('ActivityInterests', {
    direction: 'received',
  });
});

test('a push received while open is kept until it is tapped', async () => {
  await render();
  const received = onMessage.mock.calls.at(-1)[1];
  await act(async () =>
    received({
      messageId: 'm1',
      notification: { title: 'New like', body: 'HIM2 liked your profile.' },
      data: { type: 'profile_liked', profile_id: 'HIM2' },
    }),
  );
  await act(async () => {});
  expect((await loadUnread()).map(item => item.id)).toEqual(['m1']);
  // Shown with the message id, so a tap can be matched to it.
  expect(notifee.displayNotification).toHaveBeenCalledWith(
    expect.objectContaining({ id: 'm1', title: 'New like' }),
  );

  const pressed = notifee.onForegroundEvent.mock.calls.at(-1)[0];
  await act(async () =>
    pressed({
      type: EventType.PRESS,
      detail: {
        notification: {
          id: 'm1',
          data: { type: 'profile_liked', profile_id: 'HIM2' },
        },
      },
    }),
  );
  await act(async () => {});
  expect(await loadUnread()).toEqual([]);
  expect(navigationRef.navigate).toHaveBeenCalledWith('MemberProfile', {
    profileId: 'HIM2',
  });
});

// Calls the screen's AppState listeners (React Native's Jest mock records them).
const becomeActive = () =>
  AppState.addEventListener.mock.calls
    .filter(([event]) => event === 'change')
    .forEach(([, listener]) => listener('active'));

test('a notification that launched or brought back the app opens its screen once', async () => {
  const liked = {
    notification: {
      id: 'n1',
      data: { type: 'profile_liked', profile_id: 'HIM2' },
    },
  };
  notifee.getInitialNotification.mockResolvedValueOnce(liked);
  await render();
  await act(async () => {});
  expect(navigationRef.navigate).toHaveBeenCalledWith('MemberProfile', {
    profileId: 'HIM2',
  });

  // The same one reported again (a press event, a return to the app) is
  // not opened twice; a new one is.
  notifee.getInitialNotification.mockResolvedValueOnce(liked);
  await act(async () => becomeActive());
  const pressed = notifee.onForegroundEvent.mock.calls.at(-1)[0];
  await act(async () => pressed({ type: EventType.PRESS, detail: liked }));
  expect(navigationRef.navigate).toHaveBeenCalledTimes(1);

  notifee.getInitialNotification.mockResolvedValueOnce({
    notification: { id: 'n2', data: { type: 'low_wallet' } },
  });
  await act(async () => becomeActive());
  expect(navigationRef.navigate).toHaveBeenLastCalledWith('Wallet', undefined);
});

test('a tap handed on from the background handler opens its screen', async () => {
  await render();
  await act(async () =>
    pushNotifications.handleBackgroundEvent({
      type: EventType.PRESS,
      detail: {
        notification: { id: 'n3', data: { type: 'interest_received' } },
      },
    }),
  );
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
