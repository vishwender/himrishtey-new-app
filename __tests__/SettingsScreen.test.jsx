import React from 'react';
import {
  AccessibilityInfo,
  Alert,
  Linking,
  Share,
  Switch,
} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { rateApp } from '../src/api/appApi';
import SettingsScreen from '../src/screens/account/SettingsScreen';
import { ROW_OPEN_DELAY } from '../src/components/account/AccountRow';

jest.mock('../src/api/appApi', () => ({ rateApp: jest.fn() }));

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

const mockSignOut = jest.fn();
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1 }, signOut: mockSignOut }),
}));

const mockSetReminderEnabled = jest.fn();
const mockPrefs = { lowWallet: true, membershipExpiry: false };
jest.mock('../src/context/NotificationContext', () => ({
  useNotifications: () => ({
    prefs: mockPrefs,
    setReminderEnabled: mockSetReminderEnabled,
  }),
}));

const mockPush = { available: false, enabled: false, setEnabled: jest.fn() };
jest.mock('../src/context/PushNotificationContext', () => ({
  PUSH_PERMISSION_DENIED: 'PUSH_PERMISSION_DENIED',
  usePushNotifications: () => mockPush,
}));

const { act } = ReactTestRenderer;

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  // Remove animations on: rows act at once, without waiting for their
  // icon's shake (tested on its own below).
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
  mockSetReminderEnabled.mockResolvedValue();
  mockSignOut.mockResolvedValue();
  mockPush.available = false;
  mockPush.enabled = false;
  mockPush.setEnabled.mockResolvedValue();
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

async function render() {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider>
        <SettingsScreen />
      </SafeAreaProvider>,
    );
  });
  mounted = renderer;
  const root = renderer.root;
  const texts = () =>
    root
      .findAll(n => n.type === 'Text')
      .map(n => [].concat(n.props.children).join(''))
      .join(' | ');
  const button = label =>
    root.find(
      n =>
        ['button', 'radio'].includes(n.props.accessibilityRole) &&
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === label ||
          n.findAll(t => t.type === 'Text' && t.props.children === label)
            .length > 0),
    );
  const press = async label => act(async () => button(label).props.onPress());
  return { root, texts, button, press };
}

test('shows every section and the app version', async () => {
  const screen = await render();
  const text = screen.texts();
  for (const title of [
    'Account',
    'Notifications',
    'App',
    'About',
  ]) {
    expect(text).toContain(title);
  }
  expect(text).toContain('Version 1.0 (1)');
});

test('with animations on, a row shakes its icon and opens once, a moment later', async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(false);
  const screen = await render();
  await screen.press('Change Password');
  await screen.press('Change Password');
  expect(mockNavigate).not.toHaveBeenCalled();
  await act(() => new Promise(resolve => setTimeout(resolve, ROW_OPEN_DELAY)));
  expect(mockNavigate).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenCalledWith('ChangePassword');
});

test('account, help, about and danger rows open their screens', async () => {
  const screen = await render();
  for (const [label, route] of [
    ['Profile Verification', 'ProfileVerification'],
    ['Change Password', 'ChangePassword'],
    ['Profile Visibility', 'ProfileVisibility'],
    ['Help & Support', 'Help'],
    ['About HimRishtey', 'About'],
    ['Delete Account', 'DeleteAccount'],
  ]) {
    await screen.press(label);
    expect(mockNavigate).toHaveBeenLastCalledWith(route);
  }
  // The policy pages are on the About screen.
  expect(screen.texts()).not.toContain('Privacy Policy');
});

test('reminder switches show and change the saved choice', async () => {
  const screen = await render();
  const switches = screen.root.findAllByType(Switch);
  expect(
    switches.map(s => [s.props.accessibilityLabel, s.props.value]),
  ).toEqual([
    ['Push notifications', false],
    ['Low wallet balance', true],
    ['Membership expiry', false],
  ]);
  await act(async () => switches[2].props.onValueChange(true));
  expect(mockSetReminderEnabled).toHaveBeenCalledWith('membershipExpiry', true);
});

test("with animations on, flipping a switch shakes its icon and saves at once", async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(false);
  const { Animated } = require('react-native');
  const timing = jest
    .spyOn(Animated, 'timing')
    .mockReturnValue({ start: jest.fn(), stop: jest.fn() });
  const screen = await render();
  const expiry = screen.root
    .findAllByType(Switch)
    .find(s => s.props.accessibilityLabel === 'Membership expiry');
  await act(async () => expiry.props.onValueChange(true));
  expect(timing).toHaveBeenCalledTimes(1);
  expect(mockSetReminderEnabled).toHaveBeenCalledWith('membershipExpiry', true);
  timing.mockRestore();
});

test('the membership expiry switch has the calendar clock icon', async () => {
  const screen = await render();
  // The lucide mock names each icon component after the icon.
  const icons = screen.root
    .findAll(n => typeof n.type === 'function' && n.type.displayName)
    .map(n => n.type.displayName);
  expect(icons).toContain('CalendarClock');
  expect(icons).not.toContain('Crown');
});

test('a reminder choice that cannot be saved says so', async () => {
  mockSetReminderEnabled.mockRejectedValue(new Error('disk'));
  const screen = await render();
  await act(async () =>
    screen.root.findAllByType(Switch)[1].props.onValueChange(false),
  );
  expect(Alert.alert.mock.calls[0][0]).toBe('Setting not saved');
});

test('Share the App shares the Play Store link', async () => {
  jest.spyOn(Share, 'share').mockResolvedValue({});
  const screen = await render();
  await screen.press('Share the App');
  expect(Share.share).toHaveBeenCalledWith({
    message: expect.stringContaining(
      'https://play.google.com/store/apps/details?id=com.app.himrishtey',
    ),
  });
});

test('Log out is on the Account tab, not here', async () => {
  const screen = await render();
  const text = screen.texts();
  expect(text).not.toContain('Account Actions');
  expect(text).not.toContain('Log out');
});

describe('Rate the App', () => {
  async function openSheet() {
    const screen = await render();
    await screen.press('Rate the App');
    return screen;
  }

  test('checks stars and a comment before sending', async () => {
    const screen = await openSheet();
    await screen.press('Send Rating');
    const text = screen.texts();
    expect(text).toContain('Please choose from 1 to 5 stars.');
    expect(text).toContain('Please tell us a little about your rating.');
    expect(rateApp).not.toHaveBeenCalled();
  });

  test('sends the rating and offers the Play Store', async () => {
    rateApp.mockResolvedValue('Thank you for rating us.');
    jest.spyOn(Linking, 'openURL').mockResolvedValue();
    const screen = await openSheet();

    await screen.press('4 stars');
    const input = screen.root.find(
      n =>
        n.props.accessibilityLabel === 'Your comments' &&
        typeof n.props.onChangeText === 'function',
    );
    await act(async () => input.props.onChangeText('  Easy to use  '));
    await screen.press('Send Rating');

    expect(rateApp).toHaveBeenCalledWith(4, 'Easy to use');
    expect(screen.texts()).toContain('Thank you for rating us.');
    await screen.press('Rate on Play Store');
    expect(Linking.openURL).toHaveBeenCalledWith(
      'https://play.google.com/store/apps/details?id=com.app.himrishtey',
    );
    await screen.press('Done');
    expect(screen.texts()).not.toContain('Thank you for rating us.');
  });

  test("the API's field errors show under their fields", async () => {
    rateApp.mockRejectedValue({
      message: 'The given data was invalid.',
      fieldErrors: { description: ['The description field is required.'] },
    });
    const screen = await openSheet();
    await screen.press('5 stars');
    const input = screen.root.find(
      n =>
        n.props.accessibilityLabel === 'Your comments' &&
        typeof n.props.onChangeText === 'function',
    );
    await act(async () => input.props.onChangeText('Good'));
    await screen.press('Send Rating');

    const text = screen.texts();
    expect(text).toContain('The description field is required.');
    expect(text).not.toContain('The given data was invalid.');
  });
});

test('push notifications: off and disabled until Firebase is set up', async () => {
  const screen = await render();
  const push = screen.root.findAllByType(Switch)[0];
  expect(push.props.disabled).toBe(true);
  expect(push.props.value).toBe(false);
  expect(screen.texts()).toContain(
    'Not available in this version of the app yet',
  );
});

test('push notifications: the switch turns push on and off', async () => {
  mockPush.available = true;
  mockPush.enabled = true;
  const screen = await render();
  const push = screen.root.findAllByType(Switch)[0];
  expect(push.props.disabled).toBe(false);
  expect(push.props.value).toBe(true);
  expect(screen.texts()).toContain(
    'Alerts on this phone, even when the app is closed',
  );
  await act(async () => push.props.onValueChange(false));
  expect(mockPush.setEnabled).toHaveBeenCalledWith(false);
  expect(mockSetReminderEnabled).not.toHaveBeenCalled();
});

test('push notifications: without the permission it offers the phone settings', async () => {
  mockPush.available = true;
  mockPush.setEnabled.mockRejectedValueOnce(
    Object.assign(new Error('Notifications are turned off for this app.'), {
      code: 'PUSH_PERMISSION_DENIED',
    }),
  );
  const openSettings = jest
    .spyOn(Linking, 'openSettings')
    .mockResolvedValue();
  const screen = await render();
  const push = screen.root.findAllByType(Switch)[0];
  await act(async () => push.props.onValueChange(true));

  const [title, message, buttons] = Alert.alert.mock.calls.at(-1);
  expect(title).toBe('Notifications are off');
  expect(message).toBe('Notifications are turned off for this app.');
  await act(async () =>
    buttons.find(b => b.text === 'Open settings').onPress(),
  );
  expect(openSettings).toHaveBeenCalled();
});
