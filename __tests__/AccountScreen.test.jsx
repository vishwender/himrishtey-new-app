import React from 'react';
import { AccessibilityInfo, Alert, Animated, Linking } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';

import createTestQueryClient from '../jest/queryClient';

import { getCurrentMember } from '../src/api/authApi';
import AccountScreen from '../src/screens/account/AccountScreen';
import { ROW_OPEN_DELAY } from '../src/components/account/AccountRow';

jest.mock('../src/api/authApi', () => ({ getCurrentMember: jest.fn() }));

const mockSignOut = jest.fn();
const mockUser = {
  id: 1,
  profile_id: 'HR1',
  full_name: 'Session Name',
  profile_completed: 40,
  city_living_in: 'Shimla',
  state_living_in: 'Himachal Pradesh',
};
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, signOut: mockSignOut }),
}));

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useNavigation: () => ({ navigate: mockNavigate }),
    // Runs like a mount effect: the screen counts as focused once.
    useFocusEffect: effect => useEffect(effect, [effect]),
  };
});

const { act } = ReactTestRenderer;

const fresh = {
  ...mockUser,
  full_name: 'Fresh Name',
  profile_completed: 72,
  relationship_manager: { name: 'Asha', contact_number: '9876543210' },
};

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  getCurrentMember.mockResolvedValue(fresh);
  mockSignOut.mockResolvedValue();
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(false);
  // The completion count-up finishes at once (Jest runs no frames).
  jest.spyOn(Animated, 'timing').mockImplementation((value, config) => ({
    start: done => {
      value.setValue(config.toValue);
      done?.({ finished: true });
    },
    stop: () => {},
  }));
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

async function render() {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      // A fresh cache per test (see ActivitiesScreens.test.jsx).
      <QueryClientProvider client={createTestQueryClient()}>
        <SafeAreaProvider>
          <AccountScreen />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
  });
  mounted = renderer;
  const root = renderer.root;
  const texts = () =>
    root
      .findAll(n => n.type === 'Text')
      .map(n => [].concat(n.props.children).join(''))
      .join(' | ');
  const buttons = title =>
    root.findAll(
      n =>
        n.props.accessibilityRole === 'button' &&
        typeof n.props.onPress === 'function' &&
        n.props.accessibilityLabel === title,
    );
  return { root, texts, buttons };
}

// Presses a button of the last Alert.alert call.
async function answerAlert(text) {
  const options = Alert.alert.mock.calls.at(-1)[2];
  await act(async () => options.find(b => b.text === text).onPress());
}

test('shows the refreshed profile card and relationship manager', async () => {
  const screen = await render();
  const text = screen.texts();

  expect(getCurrentMember).toHaveBeenCalledTimes(1);
  expect(text).toContain('Manage your matrimonial profile.');
  expect(text).toContain('Fresh Name');
  expect(text).toContain('HR1');
  expect(text).toContain('Shimla, Himachal Pradesh');
  expect(text).toContain('72%');
  expect(
    screen.root.find(n => n.props.accessibilityRole === 'progressbar').props
      .accessibilityValue.now,
  ).toBe(72);
  expect(text).toContain('Asha');
  expect(text).toContain('9876543210');
});

// Taps a row: it shakes its icon and runs ROW_OPEN_DELAY ms later.
async function pressRow(button) {
  await act(async () => button.props.onPress());
  await act(() => new Promise(resolve => setTimeout(resolve, ROW_OPEN_DELAY)));
}

test('a row opens its screen once, however often it is tapped meanwhile', async () => {
  const screen = await render();
  const button = screen.buttons('My Wallet')[0];
  await act(async () => button.props.onPress());
  await act(async () => button.props.onPress());
  await act(async () => button.props.onPress());
  expect(mockNavigate).not.toHaveBeenCalled();
  await act(() => new Promise(resolve => setTimeout(resolve, ROW_OPEN_DELAY)));
  expect(mockNavigate).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenCalledWith('Wallet');
});

test('every row opens its screen', async () => {
  const screen = await render();

  for (const [title, route] of [
    ['Edit Profile', 'EditProfile'],
    ['My Photos', 'MyPhotos'],
    ['My Membership', 'Membership'],
    ['My Wallet', 'Wallet'],
    ['Membership Plans', 'MembershipPlans'],
    ['Settings', 'Settings'],
  ]) {
    const button = screen.buttons(title)[0];
    expect(button.props.accessibilityState.disabled).toBe(false);
    await pressRow(button);
    expect(mockNavigate).toHaveBeenLastCalledWith(route);
  }

  expect(
    screen.root.findAll(n => n.props.accessibilityHint === 'Coming soon'),
  ).toHaveLength(0);
  expect(mockNavigate).toHaveBeenCalledTimes(6);
});

test("My Membership shows the plan's tier icon; Membership Plans has layers", async () => {
  getCurrentMember.mockResolvedValue({ ...fresh, plan_name: 'Premium+' });
  let screen = await render();
  // The lucide mock names each icon component after the icon.
  const rowIcon = title =>
    screen.root.find(
      n => n.props.title === title && typeof n.props.icon === 'function',
    ).props.icon.displayName;

  expect(rowIcon('My Membership')).toBe('Gem');
  expect(rowIcon('Membership Plans')).toBe('Layers');

  // The API's membership type decides, not the plan's name.
  getCurrentMember.mockResolvedValue({
    ...fresh,
    plan_name: 'Gold',
    membership_type_name: 'Normal Membership',
  });
  screen = await render();
  expect(rowIcon('My Membership')).toBe('Award');
});

test('View My Profile opens My Profile', async () => {
  const screen = await render();
  const button = screen.root.find(
    n => n.props.title === 'View My Profile' && n.props.onPress,
  );
  expect(button.props.disabled).toBeFalsy();
  await act(async () => button.props.onPress());
  expect(mockNavigate).toHaveBeenCalledWith('MyProfile');
});

test('Log out asks first, then signs out', async () => {
  const screen = await render();
  await pressRow(screen.buttons('Log out')[0]);
  expect(mockSignOut).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Log out?',
    'Are you sure you want to log out?',
    expect.any(Array),
  );
  await answerAlert('Log out');
  expect(mockSignOut).toHaveBeenCalledTimes(1);
});

test('a failed log out says so', async () => {
  mockSignOut.mockRejectedValue(new Error('offline'));
  const screen = await render();
  await pressRow(screen.buttons('Log out')[0]);
  await answerAlert('Log out');
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Unable to log out',
    'Please try again.',
  );
});

test('a failed refresh keeps the session details and offers Retry', async () => {
  getCurrentMember.mockRejectedValue({ message: 'Network error' });
  const screen = await render();
  let text = screen.texts();

  expect(text).toContain('Network error');
  expect(text).toContain('Showing your last available account details.');
  expect(text).toContain('Session Name');
  expect(text).toContain('40%');
  expect(text).toContain('Relationship manager details are not available yet.');

  getCurrentMember.mockResolvedValue(fresh);
  await act(async () =>
    screen.buttons('Retry loading your profile')[0].props.onPress(),
  );
  text = screen.texts();
  expect(text).not.toContain('Network error');
  expect(text).toContain('Fresh Name');
});

test('a profile for another member counts as failed', async () => {
  getCurrentMember.mockResolvedValue({
    ...fresh,
    id: 2,
    full_name: 'Someone Else',
  });
  const screen = await render();
  expect(screen.texts()).toContain('Unable to refresh your profile.');
  expect(screen.texts()).not.toContain('Someone Else');
});

test('no manager assigned says so', async () => {
  getCurrentMember.mockResolvedValue({ ...fresh, relationship_manager: null });
  const screen = await render();
  expect(screen.texts()).toContain('No relationship manager assigned yet.');
  expect(screen.buttons('Call Asha')).toHaveLength(0);
});

test('the manager can be called or messaged on WhatsApp', async () => {
  const screen = await render();

  const number = screen.root.find(
    n => n.type === 'Text' && n.props.accessibilityRole === 'link',
  );
  await act(async () => number.props.onPress());
  expect(Linking.openURL).toHaveBeenLastCalledWith('tel:9876543210');

  await act(async () => screen.buttons('Call Asha')[0].props.onPress());
  expect(Linking.openURL).toHaveBeenLastCalledWith('tel:9876543210');

  await act(async () =>
    screen.buttons('Chat with Asha on WhatsApp')[0].props.onPress(),
  );
  expect(Linking.openURL).toHaveBeenLastCalledWith(
    'https://wa.me/919876543210',
  );
});

test('a link no app can open says so', async () => {
  Linking.openURL.mockRejectedValue(new Error('no handler'));
  const screen = await render();
  await act(async () => screen.buttons('Call Asha')[0].props.onPress());
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Unable to open',
    expect.stringContaining('No app could open this.'),
  );
});

test('the profile card shows Verified only for a verified member', async () => {
  let screen = await render();
  expect(screen.texts()).not.toContain('Verified');
  expect(
    screen.root.findAll(n => n.props.accessibilityLabel === 'Verified profile'),
  ).toHaveLength(0);
  act(() => mounted.unmount());

  getCurrentMember.mockResolvedValue({ ...fresh, member_type: 'Verified' });
  screen = await render();
  expect(screen.texts()).toContain('Verified');
  expect(
    screen.root.findAll(
      n =>
        typeof n.type === 'string' &&
        n.props.accessibilityLabel === 'Verified profile',
    ),
  ).toHaveLength(1);
});

test('a manager without a number has no call buttons', async () => {
  getCurrentMember.mockResolvedValue({
    ...fresh,
    relationship_manager: { name: 'Asha', contact_number: null },
  });
  const screen = await render();
  expect(screen.texts()).toContain('Not available');
  expect(screen.buttons('Call Asha')).toHaveLength(0);
  expect(screen.buttons('Chat with Asha on WhatsApp')).toHaveLength(0);
});

test('the completion bar fills from empty as its percentage counts up', async () => {
  const screen = await render();
  // Started from 0 on showing, and ended on the refreshed value.
  // The bar on the native driver, the number in JS (native frames do not
  // reach the text's listener on the phone).
  const targets = Animated.timing.mock.calls.map(([, config]) => config);
  expect(targets.slice(-2)).toEqual([
    expect.objectContaining({
      toValue: 72,
      duration: 1000,
      useNativeDriver: true,
    }),
    expect.objectContaining({
      toValue: 72,
      duration: 1000,
      useNativeDriver: false,
    }),
  ]);
  expect(screen.texts()).toContain('72%');
  const bar = screen.root.find(
    n => n.props.accessibilityRole === 'progressbar',
  );
  expect(bar.props.accessibilityValue.now).toBe(72);
});

test('with Remove animations on, the completion shows at once', async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(true);
  const screen = await render();
  expect(Animated.timing).not.toHaveBeenCalled();
  expect(screen.texts()).toContain('72%');
});
