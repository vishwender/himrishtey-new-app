import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getAccountStatus } from '../src/api/accountApi';
import { getCurrentMember } from '../src/api/authApi';
import { getWallet } from '../src/api/walletApi';
import AppHeader from '../src/components/AppHeader';
import {
  NotificationProvider,
  useNotifications,
} from '../src/context/NotificationContext';

jest.mock('../src/api/walletApi', () => ({ getWallet: jest.fn() }));
jest.mock('../src/api/authApi', () => ({ getCurrentMember: jest.fn() }));
jest.mock('../src/api/accountApi', () => ({ getAccountStatus: jest.fn() }));

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

const mockAuth = { user: null, signOut: jest.fn() };
jest.mock('../src/context/AuthContext', () => ({ useAuth: () => mockAuth }));

const { act } = ReactTestRenderer;

const member = {
  id: 1,
  profile_id: 'HR1',
  full_name: 'Me',
  membership_days_remaining: 3,
  membership_expires_on: '2026-12-15',
};

let mounted;
let notifications;
function Probe() {
  notifications = useNotifications();
  return null;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockAuth.user = member;
  getCurrentMember.mockResolvedValue(member);
  getAccountStatus.mockResolvedValue({ active: true });
  getWallet.mockResolvedValue({ member_id: 1, balance: '4', currency: 'INR' });
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

async function render(header = <AppHeader variant="banner" />) {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider>
        <NotificationProvider>
          <Probe />
          {header}
        </NotificationProvider>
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
  const find = label =>
    root.findAll(
      n =>
        n.props.accessibilityRole === 'button' &&
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === label ||
          n.findAll(t => t.type === 'Text' && t.props.children === label)
            .length > 0),
    );
  const press = async label => {
    await act(async () => find(label)[0].props.onPress());
  };
  return { root, texts, find, press };
}

test('checks wallet and membership on sign in and shows the unread count', async () => {
  const screen = await render();

  expect(getWallet).toHaveBeenCalledTimes(1);
  expect(getCurrentMember).toHaveBeenCalledTimes(1);
  expect(notifications.items.map(item => item.id)).toEqual([
    'low-wallet',
    'membership-2026-12-15',
  ]);
  expect(screen.find('Notifications, 2 unread')).toHaveLength(1);
});

test('the bell opens the panel; Mark all marks them read', async () => {
  const screen = await render();

  await screen.press('Notifications, 2 unread');
  // Opening rechecks.
  expect(getWallet).toHaveBeenCalledTimes(2);
  const text = screen.texts();
  expect(text).toContain('Your wallet balance is low');
  expect(text).toContain('Your membership expires in 3 days.');

  await screen.press('Mark all as read');
  expect(notifications.unreadCount).toBe(0);
  expect(screen.find('Notifications')).toHaveLength(1);
  expect(screen.find('Mark all as read')).toHaveLength(0);
});

test('a failed check keeps the last reminders and offers Retry', async () => {
  const screen = await render();

  getWallet.mockRejectedValueOnce({ message: 'offline' });
  await screen.press('Notifications, 2 unread');
  const text = screen.texts();
  expect(text).toContain('Unable to check your wallet balance.');
  expect(text).toContain('Showing reminders from the last successful check.');
  expect(text).toContain('Your wallet balance is low');

  await screen.press('Retry reminder checks');
  expect(screen.texts()).not.toContain('Unable to check');
});

test('shows the empty message when there is nothing to remind', async () => {
  getWallet.mockResolvedValue({ member_id: 1, balance: 500, currency: 'INR' });
  mockAuth.user = { ...member, membership_days_remaining: 30 };
  getCurrentMember.mockResolvedValue(mockAuth.user);
  const screen = await render();

  await screen.press('Notifications');
  expect(screen.texts()).toContain('You have no reminders right now.');
});

test('a profile check that returns no member counts as failed', async () => {
  getCurrentMember.mockResolvedValue(undefined);
  await render();
  expect(notifications.errors).toEqual([
    'Unable to check your membership expiry.',
  ]);
  // Membership reminder still comes from the session's user.
  expect(notifications.items.map(item => item.id)).toContain(
    'membership-2026-12-15',
  );
});

test('the banner header has the logo but no Search button', async () => {
  const screen = await render();
  expect(
    screen.root.findAll(n => n.props.accessibilityLabel === 'HimRishtey')
      .length,
  ).toBeGreaterThan(0);
  expect(screen.find('Search profiles')).toHaveLength(0);
});

test('the compact header shows the title, the bell and the photo menu but no Search', async () => {
  const screen = await render(<AppHeader title="My Activity" />);
  expect(screen.texts()).toContain('My Activity');
  expect(screen.find('Search profiles')).toHaveLength(0);
  expect(screen.find('Notifications, 2 unread')).toHaveLength(1);

  await screen.press('Open profile menu');
  expect(screen.texts()).toContain('Membership plan');
  await screen.press('Help & Support');
  expect(mockNavigate).toHaveBeenCalledWith('Help');

  await screen.press('Open profile menu');
  await screen.press('Settings');
  expect(mockNavigate).toHaveBeenCalledWith('Settings');
});

test('the low-balance reminder opens Wallet', async () => {
  const screen = await render();

  await screen.press('Notifications, 2 unread');
  await act(async () =>
    screen.root
      .find(
        n =>
          n.props.accessibilityRole === 'button' &&
          String(n.props.accessibilityLabel).startsWith('New. Your wallet'),
      )
      .props.onPress(),
  );
  expect(mockNavigate).toHaveBeenCalledWith('Wallet');
  expect(notifications.unreadCount).toBe(1);
  expect(screen.texts()).not.toContain('Mark all as read');
});

test('the membership reminder opens Membership', async () => {
  const screen = await render();

  await screen.press('Notifications, 2 unread');
  await act(async () =>
    screen.root
      .find(
        n =>
          n.props.accessibilityRole === 'button' &&
          String(n.props.accessibilityLabel).startsWith('New. Your membership'),
      )
      .props.onPress(),
  );
  expect(mockNavigate).toHaveBeenCalledWith('Membership');
  expect(notifications.unreadCount).toBe(1);
});

test('the photo menu plan row opens Membership', async () => {
  mockAuth.user = { ...member, plan_name: 'Gold' };
  const screen = await render();

  await screen.press('Open profile menu');
  await screen.press('Membership plan Gold, account active');
  expect(mockNavigate).toHaveBeenCalledWith('Membership');
});

test('the photo menu shows whether the account is active, checked on every opening', async () => {
  const screen = await render();
  expect(getAccountStatus).not.toHaveBeenCalled();

  await screen.press('Open profile menu');
  expect(getAccountStatus).toHaveBeenCalledTimes(1);
  expect(screen.texts()).toContain('Account active');

  await screen.press('Close profile menu');
  getAccountStatus.mockResolvedValue({ active: false });
  await screen.press('Open profile menu');
  expect(getAccountStatus).toHaveBeenCalledTimes(2);
  expect(screen.texts()).toContain('Account inactive');
  expect(screen.texts()).not.toContain('Account active');
});

test('the account status shows checking, then unavailable if the check fails', async () => {
  let fail;
  getAccountStatus.mockReturnValue(new Promise((_, reject) => (fail = reject)));
  const screen = await render();

  await screen.press('Open profile menu');
  expect(screen.texts()).toContain('Checking account…');
  await act(async () => fail({ message: 'offline' }));
  expect(screen.texts()).toContain('Account status unavailable');
});

test('a check that finishes after the menu closed is ignored', async () => {
  let finish;
  getAccountStatus.mockReturnValueOnce(
    new Promise(resolve => (finish = resolve)),
  );
  const screen = await render();

  await screen.press('Open profile menu');
  await screen.press('Close profile menu');
  getAccountStatus.mockReturnValueOnce(new Promise(() => {}));
  await screen.press('Open profile menu');
  await act(async () => finish({ active: false }));
  expect(screen.texts()).toContain('Checking account…');
  expect(screen.texts()).not.toContain('Account inactive');
});

test('the photo menu shows the wallet balance and opens Wallet', async () => {
  const screen = await render();

  expect(notifications.walletBalance).toBe(4);
  await screen.press('Open profile menu');
  expect(screen.texts()).toContain('₹4.00');
  await screen.press('Wallet balance ₹4.00');
  expect(mockNavigate).toHaveBeenCalledWith('Wallet');
});

test('signed out it provides nothing and makes no calls', async () => {
  mockAuth.user = null;
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <NotificationProvider>
        <Probe />
      </NotificationProvider>,
    );
  });
  mounted = renderer;
  expect(getWallet).not.toHaveBeenCalled();
  expect(notifications.items).toEqual([]);
});

test('reminders turned off in Settings are left out and the choice is saved', async () => {
  const AsyncStorage =
    require('@react-native-async-storage/async-storage').default;
  await AsyncStorage.clear();
  await render();
  expect(notifications.items.map(item => item.id)).toEqual([
    'low-wallet',
    'membership-2026-12-15',
  ]);
  expect(notifications.prefs).toEqual({
    lowWallet: true,
    membershipExpiry: true,
  });

  await act(async () => notifications.setReminderEnabled('lowWallet', false));
  expect(notifications.items.map(item => item.id)).toEqual([
    'membership-2026-12-15',
  ]);
  expect(notifications.unreadCount).toBe(1);
  expect(JSON.parse(await AsyncStorage.getItem('reminderPrefs:1'))).toEqual({
    lowWallet: false,
    membershipExpiry: true,
  });

  // A new session for the same account reads the saved choice.
  act(() => mounted.unmount());
  mounted = null;
  await render();
  expect(notifications.prefs.lowWallet).toBe(false);
  expect(notifications.items.map(item => item.id)).toEqual([
    'membership-2026-12-15',
  ]);
  await AsyncStorage.clear();
});
