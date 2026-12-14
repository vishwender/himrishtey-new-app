import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getCurrentMember } from '../src/api/authApi';
import AccountScreen from '../src/screens/account/AccountScreen';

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
  getCurrentMember.mockResolvedValue(fresh);
  mockSignOut.mockResolvedValue();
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
        <AccountScreen />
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

test('built screens open; the rest say Coming soon and are disabled', async () => {
  const screen = await render();

  for (const [title, route] of [
    ['Edit Profile', 'EditProfile'],
    ['My Membership', 'Membership'],
    ['My Wallet', 'Wallet'],
    ['Membership Plans', 'MembershipPlans'],
    ['Profile Verification', 'ProfileVerification'],
    ['Change Password', 'ChangePassword'],
    ['Profile Visibility', 'ProfileVisibility'],
    ['Delete Account', 'DeleteAccount'],
  ]) {
    const button = screen.buttons(title)[0];
    expect(button.props.accessibilityState.disabled).toBe(false);
    await act(async () => button.props.onPress());
    expect(mockNavigate).toHaveBeenLastCalledWith(route);
  }

  for (const title of ['My Photos']) {
    const node = screen.root.find(
      n =>
        n.props.accessibilityRole === 'button' &&
        n.props.accessibilityLabel === title &&
        n.props.accessibilityHint === 'Coming soon',
    );
    expect(node.props.accessibilityState.disabled).toBe(true);
  }
  expect(mockNavigate).toHaveBeenCalledTimes(8);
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
  await act(async () => screen.buttons('Log out')[0].props.onPress());
  expect(mockSignOut).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Log out',
    'Are you sure you want to log out?',
    expect.any(Array),
  );
  await answerAlert('Log out');
  expect(mockSignOut).toHaveBeenCalledTimes(1);
});

test('a failed log out says so', async () => {
  mockSignOut.mockRejectedValue(new Error('offline'));
  const screen = await render();
  await act(async () => screen.buttons('Log out')[0].props.onPress());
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
});
