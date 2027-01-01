import React from 'react';
import { Alert, AppState, Linking, Modal } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getAppVersion } from '../src/api/appApi';
import UpdatePopup from '../src/components/update/UpdatePopup';
import {
  AppUpdateProvider,
  useAppUpdate,
} from '../src/context/AppUpdateContext';
import { REOPEN_AFTER } from '../src/services/appReturn';
import { LATER_FOR } from '../src/services/appVersion';
import { brand } from '../src/theme';

jest.mock('../src/api/appApi', () => ({ getAppVersion: jest.fn() }));

// The mocked app is build 1.
const AVAILABLE = { latest_build: 3, minimum_build: null };
const REQUIRED = { latest_build: 3, minimum_build: 2 };

let tree;
let status;
let appState;
let now;
function Probe() {
  status = useAppUpdate().status;
  return <UpdatePopup />;
}
beforeEach(async () => {
  await AsyncStorage.clear();
  now = 1000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appState = listener;
    return { remove: jest.fn() };
  });
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  getAppVersion.mockReset().mockResolvedValue(AVAILABLE);
});
afterEach(async () => {
  await act(async () => tree?.unmount());
  tree = null;
  jest.restoreAllMocks();
});

async function open() {
  await act(async () => tree?.unmount());
  await act(async () => {
    tree = ReactTestRenderer.create(
      <AppUpdateProvider>
        <Probe />
      </AppUpdateProvider>,
    );
  });
}
async function press(title) {
  const button = tree.root.findAll(
    n => n.props.title === title && typeof n.props.onPress === 'function',
  )[0];
  await act(async () => button.props.onPress());
}
async function leaveFor(time) {
  await act(async () => appState('background'));
  now += time;
  await act(async () => appState('active'));
}

test('Later hides the offer for three days', async () => {
  await open();
  expect(status).toBe('available');
  await press('Later');
  expect(status).toBeNull();
  await open();
  expect(status).toBeNull();
  now += LATER_FOR;
  await open();
  expect(status).toBe('available');
  // The back button is Later too.
  await act(async () => tree.root.findByType(Modal).props.onRequestClose());
  await open();
  expect(status).toBeNull();
});

test('Update opens Google Play, and is offered again if not done', async () => {
  await open();
  await press('Update');
  expect(Linking.openURL).toHaveBeenCalledWith(brand.links.playStore);
  expect(status).toBeNull();
  await open();
  expect(status).toBe('available');
});

test('says so when Google Play cannot be opened', async () => {
  Linking.openURL.mockRejectedValue(new Error('none'));
  await open();
  await press('Update');
  expect(Alert.alert.mock.calls[0][0]).toBe('Unable to open Google Play');
  expect(status).toBe('available');
});

test('a failed check asks for nothing and is tried again on return', async () => {
  getAppVersion.mockRejectedValueOnce({ message: 'Network error' });
  await open();
  expect(status).toBeNull();
  await leaveFor(1000);
  expect(status).toBe('available');
});

test('checks again when opened again, not after a moment away', async () => {
  getAppVersion.mockResolvedValue(null);
  await open();
  await leaveFor(1000);
  expect(getAppVersion).toHaveBeenCalledTimes(1);
  await leaveFor(REOPEN_AFTER);
  expect(getAppVersion).toHaveBeenCalledTimes(2);
});

test('a required update stays, and clears once it is no longer required', async () => {
  getAppVersion.mockResolvedValue(REQUIRED);
  await open();
  expect(status).toBe('required');
  // A failed check does not unlock it.
  getAppVersion.mockRejectedValueOnce({ message: 'Network error' });
  await leaveFor(1000);
  expect(status).toBe('required');
  getAppVersion.mockResolvedValue({ latest_build: 1, minimum_build: 1 });
  await leaveFor(1000);
  expect(status).toBeNull();
});
