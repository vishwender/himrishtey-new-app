import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';

import createTestQueryClient from '../jest/queryClient';

import { getCurrentMember } from '../src/api/authApi';
import { getWallet } from '../src/api/walletApi';
import AsyncStorage from '@react-native-async-storage/async-storage';
import AppHeader from '../src/components/AppHeader';
import {
  loadUnread,
  saveUnreadMessage,
} from '../src/services/unreadNotifications';
import {
  NotificationProvider,
  useNotifications,
} from '../src/context/NotificationContext';

jest.mock('../src/api/walletApi', () => ({ getWallet: jest.fn() }));
jest.mock('../src/api/authApi', () => ({ getCurrentMember: jest.fn() }));

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

let mockBeforeSignOut = [];
const mockAuth = {
  user: null,
  signOut: jest.fn(),
  addBeforeSignOut: task => {
    mockBeforeSignOut.push(task);
    return () => {
      mockBeforeSignOut = mockBeforeSignOut.filter(t => t !== task);
    };
  },
};
jest.mock('../src/context/AuthContext', () => ({ useAuth: () => mockAuth }));

const { act } = ReactTestRenderer;

const member = {
  id: 1,
  profile_id: 'HR1',
  full_name: 'Me',
  membership_days_remaining: 3,
  membership_expires_on: '2026-12-15',
  is_active: true,
};

let mounted;
let notifications;
function Probe() {
  notifications = useNotifications();
  return null;
}

beforeEach(async () => {
  jest.clearAllMocks();
  mockBeforeSignOut = [];
  await AsyncStorage.clear();
  mockAuth.user = member;
  getCurrentMember.mockResolvedValue(member);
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
      <QueryClientProvider client={createTestQueryClient()}>
        <SafeAreaProvider>
          <NotificationProvider>
            <Probe />
            {header}
          </NotificationProvider>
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

test('is ready only once the first check and the saved pushes have loaded', async () => {
  let finishWallet;
  getWallet.mockReturnValue(new Promise(resolve => (finishWallet = resolve)));
  await saveUnreadMessage({
    messageId: 'm1',
    sentTime: Date.now(),
    notification: { title: 'New like', body: 'HIM2 liked your profile.' },
    data: { type: 'profile_liked', profile_id: 'HIM2' },
  });
  await render();
  expect(notifications.ready).toBe(false);

  await act(async () =>
    finishWallet({ member_id: 1, balance: '4', currency: 'INR' }),
  );
  expect(notifications.ready).toBe(true);
  // Both reminders and the saved push are counted by then.
  expect(notifications.unreadCount).toBe(3);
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
  expect(screen.texts()).toContain('No new notifications.');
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
  expect(screen.find('Search Profiles')).toHaveLength(0);
});

test('the compact header shows the title, the bell and the photo menu but no Search', async () => {
  const screen = await render(<AppHeader title="Activities" />);
  expect(screen.texts()).toContain('Activities');
  expect(screen.find('Search Profiles')).toHaveLength(0);
  expect(screen.find('Notifications, 2 unread')).toHaveLength(1);

  await screen.press('Open profile menu');
  expect(screen.texts()).not.toContain('Membership plan');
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

test('unread pushes follow the reminders until read, and open their screen', async () => {
  await saveUnreadMessage({
    messageId: 'm1',
    sentTime: Date.now() - 5 * 60000,
    notification: { title: 'New like', body: 'HIM2 liked your profile.' },
    data: { type: 'profile_liked', profile_id: 'HIM2' },
  });
  await saveUnreadMessage({
    messageId: 'm2',
    sentTime: Date.now() - 60 * 60000,
    notification: { title: 'New interest', body: 'HIM3 sent you an interest.' },
    data: { type: 'interest_received', profile_id: 'HIM3' },
  });
  const screen = await render();

  expect(notifications.items.map(item => item.id)).toEqual([
    'low-wallet',
    'membership-2026-12-15',
    'push:m1',
    'push:m2',
  ]);
  await screen.press('Notifications, 4 unread');
  const text = screen.texts();
  expect(text).toContain('HIM2 liked your profile.');
  expect(text).toContain('5 min ago');
  expect(text).toContain('1 h ago');

  await act(async () =>
    screen.root
      .find(
        n =>
          n.props.accessibilityRole === 'button' &&
          String(n.props.accessibilityLabel).startsWith('New. New like'),
      )
      .props.onPress(),
  );
  expect(mockNavigate).toHaveBeenCalledWith('MemberProfile', {
    profileId: 'HIM2',
  });
  // Read: gone from the bell and from the phone.
  expect(notifications.items.map(item => item.id)).not.toContain('push:m1');
  expect((await loadUnread()).map(item => item.id)).toEqual(['m2']);

  // A push arriving while the app runs shows at once.
  await act(async () =>
    saveUnreadMessage({
      messageId: 'm3',
      notification: { title: 'Interest accepted', body: 'HIM4 accepted.' },
      data: { type: 'interest_accepted', profile_id: 'HIM4' },
    }),
  );
  expect(notifications.items.map(item => item.id)).toContain('push:m3');

  // Tapping an item closed the panel: open it again.
  await screen.press('Notifications, 4 unread');
  await screen.press('Mark all as read');
  expect(notifications.unreadCount).toBe(0);
  expect(notifications.items.some(item => item.push)).toBe(false);
  expect(await loadUnread()).toEqual([]);
});

test('reminder and push cards have their icons', async () => {
  await saveUnreadMessage({
    messageId: 'm1',
    notification: { title: 'New like', body: 'HIM2 liked your profile.' },
    data: { type: 'profile_liked', profile_id: 'HIM2' },
  });
  const screen = await render();
  await screen.press('Notifications, 3 unread');

  // The lucide mock draws each icon as a component named after it.
  const cardIcons = title =>
    screen.root
      .find(
        n =>
          n.props.accessibilityRole === 'button' &&
          String(n.props.accessibilityLabel).startsWith(`New. ${title}`),
      )
      .findAll(n => n.props.testID === 'card-icon' && n.type === 'View')
      .map(box =>
        box
          .findAll(n => typeof n.type === 'function' && n.type.displayName)
          .map(n => n.type.displayName)
          .find(name => name !== 'View'),
      );
  expect(cardIcons('Your wallet balance is low')).toEqual(['Wallet']);
  expect(cardIcons('Your membership expires soon')).toEqual(['CalendarClock']);
  expect(cardIcons('New like')).toEqual(['Heart']);
});

test('unread pushes are cleared before sign out', async () => {
  await saveUnreadMessage({
    messageId: 'm1',
    notification: { title: 'New like', body: 'Liked.' },
    data: { type: 'profile_liked' },
  });
  await render();
  expect(mockBeforeSignOut).toHaveLength(1);
  await act(async () => mockBeforeSignOut[0]());
  expect(await loadUnread()).toEqual([]);
  expect(notifications.items.some(item => item.push)).toBe(false);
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
  await screen.press('Membership plan Gold');
  expect(mockNavigate).toHaveBeenCalledWith('Membership');
});

test("the photo menu plan row shows the plan's tier icon", async () => {
  // The lucide mock draws each icon as a component named after it.
  const planIcon = async () => {
    const screen = await render();
    await screen.press('Open profile menu');
    return screen.root
      .find(
        n =>
          n.props.accessibilityRole === 'button' &&
          String(n.props.accessibilityLabel).startsWith('Membership plan'),
      )
      .findAll(n => typeof n.type === 'function' && n.type.displayName)
      .map(n => n.type.displayName)
      .find(name => name !== 'View' && name !== 'ChevronRight');
  };

  mockAuth.user = { ...member, plan_name: 'Premium+' };
  expect(await planIcon()).toBe('Gem');
  act(() => mounted.unmount());

  mockAuth.user = { ...member, plan_name: 'Gold' };
  expect(await planIcon()).toBe('Crown');
});

test('the photo menu shows whether the account is active, checked on every opening', async () => {
  const screen = await render();
  // The reminders' profile read (NotificationProvider), before any opening.
  const reads = getCurrentMember.mock.calls.length;

  await screen.press('Open profile menu');
  expect(getCurrentMember).toHaveBeenCalledTimes(reads + 1);
  expect(screen.texts()).toContain('Account active');

  await screen.press('Close profile menu');
  getCurrentMember.mockResolvedValue({ ...member, is_active: false });
  await screen.press('Open profile menu');
  expect(getCurrentMember).toHaveBeenCalledTimes(reads + 2);
  expect(screen.texts()).toContain('Account inactive');
  expect(screen.texts().split(' | ')).not.toContain('Account active');
});

test('the account status shows checking, then unavailable if the check fails', async () => {
  const screen = await render();
  let fail;
  getCurrentMember.mockReturnValueOnce(
    new Promise((_, reject) => (fail = reject)),
  );

  await screen.press('Open profile menu');
  expect(screen.texts()).toContain('Checking account...');
  await act(async () => fail({ message: 'offline' }));
  expect(screen.texts()).toContain('Account status unavailable');
});

test('a profile without is_active (an older API) says unavailable', async () => {
  const { is_active: _ignored, ...older } = member;
  const screen = await render();
  getCurrentMember.mockResolvedValue(older);

  await screen.press('Open profile menu');
  expect(screen.texts()).toContain('Account status unavailable');
});

test('a reopened menu shows the last answer while it checks again', async () => {
  const screen = await render();
  await screen.press('Open profile menu');
  await screen.press('Close profile menu');

  getCurrentMember.mockReturnValueOnce(new Promise(() => {}));
  await screen.press('Open profile menu');
  expect(screen.texts()).toContain('Account active');
  expect(screen.texts()).not.toContain('Checking account...');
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
