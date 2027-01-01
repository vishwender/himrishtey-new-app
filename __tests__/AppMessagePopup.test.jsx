import React from 'react';
import { AppState, Image, Modal } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { getAppMessages } from '../src/api/appApi';
import AppMessagePopup from '../src/components/messages/AppMessagePopup';
import { REOPEN_AFTER } from '../src/services/appReturn';

jest.mock('../src/api/appApi', () => ({ getAppMessages: jest.fn() }));
let mockUser = { id: 1 };
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser }),
}));
let mockUpdate = null;
jest.mock('../src/context/AppUpdateContext', () => ({
  useAppUpdate: () => ({ status: mockUpdate }),
}));
const mockNavigate = jest.fn();
let mockFocused = true;
jest.mock('@react-navigation/native', () => ({
  useIsFocused: () => mockFocused,
  useNavigation: () => ({ navigate: mockNavigate }),
}));

const greeting = { id: 4, title: 'Happy New Year!', message: 'Best wishes.' };
const older = { id: 3, title: 'Older', message: 'Hello.' };

let tree;
let appState;
let now;
beforeEach(async () => {
  await AsyncStorage.clear();
  mockUser = { id: 1 };
  mockFocused = true;
  mockUpdate = null;
  mockNavigate.mockClear();
  now = 1000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
    appState = listener;
    return { remove: jest.fn() };
  });
  jest.spyOn(Image, 'getSize').mockResolvedValue({ width: 800, height: 400 });
  getAppMessages.mockReset().mockResolvedValue([greeting, older]);
});
afterEach(async () => {
  await close();
  jest.restoreAllMocks();
});

async function open() {
  await act(async () => {
    tree = ReactTestRenderer.create(<AppMessagePopup />);
  });
}
async function close() {
  await act(async () => tree?.unmount());
  tree = null;
}
const texts = () =>
  tree.root.findAll(n => n.type === 'Text').map(n => n.props.children);
const shows = text => texts().includes(text);
async function press(label) {
  const button = tree.root.findAll(
    n =>
      typeof n.props.onPress === 'function' &&
      (n.props.accessibilityLabel === label || n.props.title === label),
  )[0];
  await act(async () => button.props.onPress());
}
async function leaveFor(time) {
  await act(async () => appState('background'));
  now += time;
  await act(async () => appState('active'));
}

test('shows a message once, and not when the app is loaded again', async () => {
  getAppMessages.mockResolvedValue([greeting]);
  await open();
  expect(shows('Happy New Year!')).toBe(true);
  expect(shows('Best wishes.')).toBe(true);
  // Reloaded without closing it: it was seen.
  await close();
  await open();
  expect(tree.toJSON()).toBeNull();
});

test('closes by the X or the back button; the next shows on the next opening', async () => {
  await open();
  await press('Close message');
  expect(tree.toJSON()).toBeNull();
  // A short time away is not a new opening.
  await leaveFor(REOPEN_AFTER - 1);
  expect(tree.toJSON()).toBeNull();
  await leaveFor(REOPEN_AFTER);
  expect(shows('Older')).toBe(true);
  await act(async () => tree.root.findByType(Modal).props.onRequestClose());
  expect(tree.toJSON()).toBeNull();
});

test('its button closes it and opens the screen; Not Now only closes it', async () => {
  const offer = {
    ...greeting,
    button: { target: 'membership_plans', label: 'View Plans' },
  };
  getAppMessages.mockResolvedValue([offer]);
  await open();
  expect(shows('OK')).toBe(false);
  await press('View Plans');
  expect(mockNavigate).toHaveBeenCalledWith('MembershipPlans');
  expect(tree.toJSON()).toBeNull();

  await close();
  await AsyncStorage.clear();
  mockNavigate.mockClear();
  await open();
  await press('Not Now');
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(tree.toJSON()).toBeNull();
});

test('each member sees it', async () => {
  getAppMessages.mockResolvedValue([greeting]);
  await open();
  await close();
  mockUser = { id: 2 };
  await open();
  expect(shows('Happy New Year!')).toBe(true);
});

test('waits, unseen, while another screen is on top', async () => {
  mockFocused = false;
  await open();
  expect(tree.toJSON()).toBeNull();
  expect(await AsyncStorage.getItem('seenAppMessages:1')).toBeNull();
  mockFocused = true;
  await act(async () => tree.update(<AppMessagePopup />));
  expect(shows('Happy New Year!')).toBe(true);
});

test('waits behind the update pop-up', async () => {
  mockUpdate = 'available';
  await open();
  expect(tree.toJSON()).toBeNull();
  mockUpdate = null;
  await act(async () => tree.update(<AppMessagePopup />));
  expect(shows('Happy New Year!')).toBe(true);
});

test('a failed load shows nothing and is tried again on return', async () => {
  getAppMessages.mockRejectedValueOnce({ message: 'Network error' });
  await open();
  expect(tree.toJSON()).toBeNull();
  await leaveFor(1000);
  expect(shows('Happy New Year!')).toBe(true);
});

test('shows the image in its own shape, or the text alone if it fails', async () => {
  const withImage = { ...greeting, image_url: 'https://a.b/c.png' };
  getAppMessages.mockResolvedValue([withImage]);
  await open();
  const image = tree.root.findAll(n => n.type === 'Image')[0];
  expect(image.props.style[1]).toEqual({ aspectRatio: 2 });
  await close();

  await AsyncStorage.clear();
  Image.getSize.mockRejectedValue(new Error('404'));
  await open();
  expect(tree.root.findAll(n => n.type === 'Image')).toHaveLength(0);
  expect(shows('Happy New Year!')).toBe(true);
});
