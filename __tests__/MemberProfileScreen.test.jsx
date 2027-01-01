import React from 'react';
import { AccessibilityInfo, Alert, Share, ToastAndroid } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';

import { addShortlist, sendInterest } from '../src/api/discoverApi';
import {
  cancelInterest,
  getContactQuote,
  getInterestStatus,
  getLikeStatus,
  getMemberProfile,
  getShortlistStatus,
  removeShortlist,
  reportProfile,
  setLiked,
  unlockContact,
} from '../src/api/memberApi';
import { queryKeys } from '../src/query/keys';
import { registerProfileList } from '../src/services/profileQueue';
import ProfileHero from '../src/components/profile/ProfileHero';
import MemberProfileScreen from '../src/screens/profile/MemberProfileScreen';
import { TAP_ANIMATIONS } from '../src/components/tapMotion';
import createTestQueryClient from '../jest/queryClient';

jest.mock('../src/api/discoverApi', () => ({
  sendInterest: jest.fn(),
  addShortlist: jest.fn(),
}));
jest.mock('../src/api/memberApi', () => ({
  getMemberProfile: jest.fn(),
  getInterestStatus: jest.fn(),
  cancelInterest: jest.fn(),
  getShortlistStatus: jest.fn(),
  removeShortlist: jest.fn(),
  getLikeStatus: jest.fn(),
  setLiked: jest.fn(),
  getContactQuote: jest.fn(),
  unlockContact: jest.fn(),
  reportProfile: jest.fn(),
}));
const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useNavigation: () => ({ navigate: mockNavigate }),
    // Runs like a mount effect: the screen counts as focused once.
    useFocusEffect: effect => useEffect(effect, [effect]),
  };
});
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      full_name: 'Me',
      email: 'me@example.com',
      profile_id: 'HR1',
    },
  }),
}));

const { act } = ReactTestRenderer;

const member = {
  id: 7,
  profile_id: 'HR7',
  full_name: 'Asha',
  member_type: 'Verified',
  birth_date_time: '1998-04-02 10:30:00',
  height: '5\' 4"',
  religion: 'Hindu',
  education: 'MBA',
  occupation: 'Engineer',
  city_living_in: 'Shimla',
  state_living_in: 'Himachal Pradesh',
};

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  // Remove animations on: the unlock dialog opens at once, without waiting
  // for the button's icon animation (tested on its own below).
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
  getMemberProfile.mockResolvedValue(member);
  getInterestStatus.mockResolvedValue({ sent: false, interest: null });
  getShortlistStatus.mockResolvedValue(false);
  getLikeStatus.mockResolvedValue(false);
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

// A fresh cache per test (see ActivitiesScreens.test.jsx).
const newClient = () => createTestQueryClient();

// The last render's cache, and a relation stored in it.
let lastClient;
const relation = kind =>
  lastClient.getQueryData(queryKeys.memberRelation(1, 7, kind));

async function renderScreen(profileId = 'HR7', listKey, client = newClient()) {
  lastClient = client;
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <SafeAreaProvider>
          <MemberProfileScreen
            route={{ params: { profileId, listKey } }}
            navigation={{ goBack: mockGoBack, replace: mockReplace }}
          />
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
    root.find(
      n =>
        n.props.accessibilityRole === 'button' &&
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === label ||
          n.findAll(t => t.type === 'Text' && t.props.children === label)
            .length > 0),
    );
  const press = async label => {
    await act(async () => find(label).props.onPress());
  };
  // Presses a button of the last Alert.alert call.
  const answerAlert = async text => {
    const buttons = Alert.alert.mock.calls.at(-1)[2];
    await act(async () => buttons.find(b => b.text === text).onPress());
  };
  return { root, texts, find, press, answerAlert };
}

test('Go back on the photo, and on a failed load, leaves the screen', async () => {
  let screen = await renderScreen();
  await screen.press('Go back');
  expect(mockGoBack).toHaveBeenCalledTimes(1);
  act(() => mounted.unmount());

  getMemberProfile.mockRejectedValueOnce({ message: 'Network error' });
  screen = await renderScreen();
  expect(screen.texts()).toContain('Network error');
  await screen.press('Go back');
  expect(mockGoBack).toHaveBeenCalledTimes(2);
});

test('scrolling up past the photo shows a floating Go back, scrolling down hides it', async () => {
  const screen = await renderScreen();
  const scrollView = screen.root.find(
    n => n.type === 'RCTScrollView' && typeof n.props.onScroll === 'function',
  );
  const scrollTo = y =>
    act(() =>
      scrollView.props.onScroll({ nativeEvent: { contentOffset: { y } } }),
    );
  const backButtons = () =>
    screen.root.findAll(
      n =>
        n.props.accessibilityLabel === 'Go back' &&
        typeof n.props.onPress === 'function' &&
        n.props.accessibilityRole === 'button',
    );
  expect(backButtons()).toHaveLength(1); // the photo's own

  scrollTo(900);
  expect(backButtons()).toHaveLength(1); // scrolling down: none floats
  scrollTo(700);
  expect(backButtons()).toHaveLength(2); // scrolling up: it floats
  await act(async () => backButtons()[1].props.onPress());
  expect(mockGoBack).toHaveBeenCalledTimes(1);

  scrollTo(800);
  expect(backButtons()).toHaveLength(1); // down again: hidden
  scrollTo(600);
  expect(backButtons()).toHaveLength(2);
  scrollTo(10);
  expect(backButtons()).toHaveLength(1); // the photo's button is back in view
});

// Drawn "Verified profile" marks (host views only).
const verifiedMarks = root =>
  root.findAll(
    n =>
      typeof n.type === 'string' &&
      n.props.accessibilityLabel === 'Verified profile',
  ).length;

test('an unverified member shows no Verified marks', async () => {
  getMemberProfile.mockResolvedValueOnce({ ...member, member_type: 'Free' });
  const screen = await renderScreen();
  expect(screen.texts()).toContain('Profile Highlights');
  expect(verifiedMarks(screen.root)).toBe(0);
});

test('loads the profile by ID and shows summary and sections with data', async () => {
  const screen = await renderScreen();

  expect(getMemberProfile).toHaveBeenCalledWith('HR7');
  expect(getInterestStatus).toHaveBeenCalledWith(7);
  expect(getShortlistStatus).toHaveBeenCalledWith(7);
  const text = screen.texts();
  // Verified: the icon next to the age (Profile Highlights has no pill).
  expect(verifiedMarks(screen.root)).toBe(1);
  expect(text).toContain('HR7');
  // The profile ID is highlighted in Profile Highlights' title row, not a
  // badge on the photo.
  expect(
    screen.root.findAll(
      n =>
        typeof n.type === 'string' &&
        n.props.accessibilityLabel === 'Profile ID HR7',
    ),
  ).toHaveLength(1);
  expect(
    screen.root.findAll(n => n.type === 'Text' && n.props.children === 'HR7'),
  ).toHaveLength(1);
  expect(text).toContain('Shimla, Himachal Pradesh');
  // Profile Highlights: each fact with its label.
  expect(text).toContain('Profile Highlights');
  expect(
    screen.root.findAll(n => n.props.accessibilityLabel === 'Education: MBA')
      .length,
  ).toBeGreaterThan(0);
  expect(text).toContain('Personal Details');
  expect(text).toContain('Religion & Community');
  expect(text).not.toContain('Family Details');
  expect(text).toContain('Contact Details');
});

test('shows the load error with Retry', async () => {
  getMemberProfile
    .mockRejectedValueOnce({ message: 'Profile not found.' })
    .mockResolvedValueOnce(member);
  const screen = await renderScreen();

  expect(screen.texts()).toContain('Profile not found.');
  await screen.press('Retry');
  expect(screen.texts()).toContain('Personal Details');
});

test('sends an interest, then offers to cancel it', async () => {
  sendInterest.mockResolvedValue({ id: 55, status: '0', sent: true });
  cancelInterest.mockResolvedValue(true);
  const screen = await renderScreen();

  // An icon on the photo; the plane is solid once the interest is sent.
  const planeFill = label =>
    screen.find(label).find(n => n.type?.displayName === 'Send').props.fill;
  expect(screen.texts()).not.toContain('Send Interest');
  expect(planeFill('Send Interest')).toBe('none');
  // Nothing is sent until the question is answered.
  await screen.press('Send Interest');
  expect(Alert.alert.mock.calls.at(-1)[0]).toBe('Send interest?');
  expect(sendInterest).not.toHaveBeenCalled();
  await screen.answerAlert('Send interest');
  expect(sendInterest).toHaveBeenCalledWith(7);
  // Stored where every card reads it (Discover drops the member).
  expect(relation('interest')).toEqual({
    sent: true,
    interest: { id: 55, status: '0' },
  });
  expect(planeFill('Cancel Interest')).not.toBe('none');

  await screen.press('Cancel Interest');
  await screen.answerAlert('Cancel interest');
  expect(cancelInterest).toHaveBeenCalledWith(55);
  expect(relation('interest')).toEqual({ sent: false, interest: null });
  expect(screen.find('Send Interest')).toBeTruthy();
});

test.each([
  ['1', 'Accepted', 'Check'],
  ['2', 'Interest Rejected', 'X'],
])(
  'an interest with status %s only shows its icon',
  async (status, label, icon) => {
    getInterestStatus.mockResolvedValue({
      sent: true,
      interest: { id: 55, status },
    });
    const screen = await renderScreen();
    const button = screen.find(label);
    expect(button.findAll(n => n.type?.displayName === icon)).toHaveLength(1);
    expect(button.props.accessibilityState.disabled).toBe(true);
  },
);

test('a profile opened again shows at once and rechecks its statuses', async () => {
  const client = newClient();
  await renderScreen('HR7', undefined, client);
  act(() => mounted.unmount());

  getShortlistStatus.mockResolvedValue(true);
  let resolveInterest;
  getInterestStatus.mockReturnValueOnce(
    new Promise(resolve => {
      resolveInterest = resolve;
    }),
  );
  const screen = await renderScreen('HR7', undefined, client);
  // The profile comes from the cache; its statuses are asked again.
  expect(getMemberProfile).toHaveBeenCalledTimes(1);
  expect(screen.texts()).toContain('Personal Details');
  expect(getInterestStatus).toHaveBeenCalledTimes(2);
  expect(screen.find('Shortlisted')).toBeTruthy();
  // The interest button waits for the fresh answer.
  expect(screen.find('Send Interest').props.accessibilityState.disabled).toBe(
    true,
  );
  await act(async () => resolveInterest({ sent: false, interest: null }));
  expect(screen.find('Send Interest').props.accessibilityState.disabled).toBe(
    false,
  );
});

test('an accepted interest disables the button', async () => {
  getInterestStatus.mockResolvedValue({
    sent: true,
    interest: { id: 3, status: '1' },
  });
  const screen = await renderScreen();

  expect(screen.find('Accepted').props.accessibilityState.disabled).toBe(true);
});

test('a failed interest asks to recheck the status first', async () => {
  sendInterest.mockRejectedValue({
    message: 'Only active members can send interests.',
  });
  const screen = await renderScreen();

  await screen.press('Send Interest');
  await screen.answerAlert('Send interest');
  expect(Alert.alert).toHaveBeenCalledWith(
    'Unable to send interest',
    'Only active members can send interests.',
  );
  expect(screen.find('Send Interest').props.accessibilityState.disabled).toBe(
    true,
  );

  getInterestStatus.mockResolvedValue({ sent: false, interest: null });
  await screen.press('Retry interest status');
  expect(screen.find('Send Interest').props.accessibilityState.disabled).toBe(
    false,
  );
});

test('shortlist toggles on and off', async () => {
  addShortlist.mockResolvedValue({ shortlisted: true });
  removeShortlist.mockResolvedValue(false);
  const screen = await renderScreen();

  // The bookmark is an outline until shortlisted, then solid.
  const bookmarkFill = label =>
    screen.find(label).find(n => n.type?.displayName === 'Bookmark').props.fill;
  expect(bookmarkFill('Shortlist')).toBe('none');

  const toast = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
  await screen.press('Shortlist');
  expect(addShortlist).toHaveBeenCalledWith(7);
  expect(screen.find('Shortlisted')).toBeTruthy();
  expect(bookmarkFill('Shortlisted')).not.toBe('none');
  expect(toast).toHaveBeenCalledWith(
    'Profile added to your Shortlisted profiles in Activities.',
    ToastAndroid.LONG,
  );

  // Removing says nothing.
  await screen.press('Shortlisted');
  expect(removeShortlist).toHaveBeenCalledWith(7);
  expect(toast).toHaveBeenCalledTimes(1);
  toast.mockRestore();
  expect(bookmarkFill('Shortlist')).toBe('none');
  expect(relation('shortlist')).toBe(false);
});

test('like and share', async () => {
  setLiked.mockResolvedValue(true);
  jest.spyOn(Share, 'share').mockResolvedValue({});
  const screen = await renderScreen();

  const toast = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
  await screen.press('Like profile');
  expect(setLiked).toHaveBeenCalledWith(7, true);
  expect(screen.find('Unlike profile')).toBeTruthy();
  expect(toast).toHaveBeenLastCalledWith(
    'Profile added to Profiles I Liked in Activities.',
    ToastAndroid.SHORT,
  );

  setLiked.mockResolvedValueOnce(false);
  await screen.press('Unlike profile');
  expect(setLiked).toHaveBeenLastCalledWith(7, false);
  expect(toast).toHaveBeenLastCalledWith(
    'Profile removed from Profiles I Liked.',
    ToastAndroid.SHORT,
  );
  toast.mockRestore();
  setLiked.mockResolvedValue(true);
  await screen.press('Like profile');

  await screen.press('Share profile');
  expect(Share.share).toHaveBeenCalledWith({
    message: 'Asha,\nShimla, Himachal Pradesh,\nProfile ID: HR7.\nHimRishtey',
  });
});

test('unlocks contact details at the quoted price', async () => {
  getContactQuote.mockResolvedValue({
    price: 10,
    wallet_balance: 50,
    already_unlocked: false,
    can_afford: true,
    profile: { id: 7, full_name: 'Asha' },
  });
  unlockContact.mockResolvedValue({
    contact_details: { mobile_number: '9876543210', email: 'asha@example.com' },
    already_unlocked: false,
    coins_deducted: 10,
    wallet_balance: 40,
  });
  const screen = await renderScreen();
  // Card title icons (lucide icons are mocked as named Views).
  const titleIcons = () =>
    screen.root
      .findAll(
        n => typeof n.type === 'string' && n.props.testID === 'section-icon',
      )
      .map(n => n.children[0]?.props.icon?.displayName);
  expect(titleIcons()).toContain('Lock');
  expect(titleIcons()).not.toContain('Phone');

  await screen.press('Unlock Contact Details');
  expect(getContactQuote).toHaveBeenCalledWith(7);
  expect(screen.texts()).toContain('₹10.00');

  await screen.press('Unlock');
  expect(unlockContact).toHaveBeenCalledWith(7, 10);
  const text = screen.texts();
  expect(text).toContain('9876543210');
  expect(text).toContain('Contact unlocked. ₹10.00 deducted.');
  expect(titleIcons()).toContain('Phone');
  expect(titleIcons()).not.toContain('Lock');
});

test('with animations on, the unlock dialog opens after the icon animation', async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(false);
  getContactQuote.mockResolvedValue({
    price: 10,
    wallet_balance: 50,
    already_unlocked: false,
    can_afford: true,
  });
  const screen = await renderScreen();
  jest.useFakeTimers();
  try {
    await screen.press('Unlock Contact Details');
    await screen.press('Unlock Contact Details');
    expect(getContactQuote).not.toHaveBeenCalled();

    await act(async () =>
      jest.advanceTimersByTime(TAP_ANIMATIONS.unlock.duration),
    );
    expect(getContactQuote).toHaveBeenCalledTimes(1);
    expect(screen.texts()).toContain('₹10.00');
  } finally {
    jest.useRealTimers();
  }
});

test('a 402 unlock shows the money needed', async () => {
  getContactQuote.mockResolvedValue({
    price: 10,
    wallet_balance: 50,
    already_unlocked: false,
    can_afford: true,
  });
  unlockContact.mockRejectedValue({
    status: 402,
    message: 'Insufficient wallet balance.',
    original: {
      response: { data: { data: { required_coins: 10, wallet_balance: 4 } } },
    },
  });
  const screen = await renderScreen();

  await screen.press('Unlock Contact Details');
  await screen.press('Unlock');
  const text = screen.texts();
  expect(text).toContain('Insufficient wallet balance.');
  expect(text).toContain('Required: ₹10.00. Wallet balance: ₹4.00.');
  expect(text).toContain('Retry Unlock');

  await screen.press('View Wallet');
  expect(mockNavigate).toHaveBeenCalledWith('Wallet');
});

test('a 403 unlock offers View Membership Plans', async () => {
  getContactQuote.mockResolvedValue({
    price: 10,
    wallet_balance: 50,
    already_unlocked: false,
    can_afford: true,
  });
  unlockContact.mockRejectedValue({
    status: 403,
    message: 'An active membership is required.',
  });
  const screen = await renderScreen();

  await screen.press('Unlock Contact Details');
  await screen.press('Unlock');
  expect(screen.texts()).toContain('An active membership is required.');
  await screen.press('View Membership Plans');
  expect(mockNavigate).toHaveBeenCalledWith('MembershipPlans');
});

test('a contact already unlocked reopens even when the balance is low', async () => {
  // The API's can_afford ignores already_unlocked.
  getContactQuote.mockResolvedValue({
    price: 10,
    wallet_balance: 4,
    already_unlocked: true,
    can_afford: false,
  });
  unlockContact.mockResolvedValue({
    contact_details: { mobile_number: '9876543210' },
    already_unlocked: true,
    coins_deducted: 0,
    wallet_balance: 4,
  });
  const screen = await renderScreen();

  await screen.press('Unlock Contact Details');
  expect(screen.texts()).toContain('Already unlocked. No additional charge.');
  expect(screen.texts()).not.toContain('Insufficient wallet balance.');
  await screen.press('Unlock');
  expect(unlockContact).toHaveBeenCalledWith(7, 10);
  expect(screen.texts()).toContain('9876543210');
});

test('a quote the wallet cannot cover offers View Wallet', async () => {
  getContactQuote.mockResolvedValue({
    price: 10,
    wallet_balance: 4,
    already_unlocked: false,
    can_afford: false,
  });
  const screen = await renderScreen();

  await screen.press('Unlock Contact Details');
  expect(screen.texts()).toContain('Insufficient wallet balance.');
  await screen.press('View Wallet');
  expect(mockNavigate).toHaveBeenCalledWith('Wallet');
  expect(unlockContact).not.toHaveBeenCalled();
  expect(screen.texts()).not.toContain('Unlock Profile');
});

test('report form checks fields, then sends the report', async () => {
  reportProfile.mockResolvedValue('Thank you. Your report has been received.');
  const screen = await renderScreen();

  await screen.press('Report profile');
  // Only a reason and the details: the API knows who is reporting.
  expect(
    screen.root.findAll(
      n => n.type === 'TextInput' && n.props.accessibilityLabel === 'Your name',
    ),
  ).toHaveLength(0);
  await screen.press('Send Report');
  expect(reportProfile).not.toHaveBeenCalled();
  expect(screen.texts()).toContain('Choose a reason.');

  await act(async () =>
    screen.root
      .find(
        n =>
          n.props.accessibilityRole === 'radio' &&
          n.props.accessibilityLabel === 'Other',
      )
      .props.onPress(),
  );
  await act(async () =>
    screen.root
      .find(
        n =>
          n.type === 'TextInput' &&
          n.props.accessibilityLabel === 'Report details',
      )
      .props.onChangeText('Fake photos'),
  );
  await screen.press('Send Report');
  expect(reportProfile).toHaveBeenCalledWith({
    memberId: 7,
    reason: 'Other',
    details: 'Fake photos',
  });
  expect(screen.texts()).toContain('Report received');
  expect(screen.texts()).toContain('Thank you. Your report has been received.');
});

describe('Previous and Next profile', () => {
  let removeList;
  afterEach(() => removeList?.());

  const register = list => {
    removeList = registerProfileList('test:list', list);
  };
  const list = (ids, extra = {}) => ({
    ids: () => ids,
    hasMore: () => false,
    loadMore: jest.fn(),
    ...extra,
  });
  const step = (profileId, which) => [
    'MemberProfile',
    { profileId, listKey: 'test:list', step: which },
  ];

  test('are not shown without a list', async () => {
    const screen = await renderScreen();
    expect(() => screen.find('Next profile')).toThrow();
    expect(() => screen.find('Previous profile')).toThrow();
    expect(screen.find('Send Interest')).toBeTruthy();
  });

  test('show on opening, below the actions on the photo', async () => {
    register(list(['HR6', 'HR7', 'HR8']));
    const screen = await renderScreen('HR7', 'test:list');
    const labels = node =>
      node
        .findAll(
          n =>
            n.props.accessibilityRole === 'button' &&
            typeof n.props.onPress === 'function',
        )
        .map(n => n.props.accessibilityLabel)
        .filter((label, i, all) => label !== all[i - 1]);
    expect(labels(screen.root.findByType(ProfileHero)).slice(-4)).toEqual([
      'Send Interest',
      'Shortlist',
      'Like profile',
      'Share profile',
    ]);
    expect(labels(screen.root).slice(-2)).toEqual([
      'Previous profile',
      'Next profile',
    ]);
  });

  test('open the next and previous profiles in place of this one', async () => {
    register(list(['HR6', 'HR7', 'HR8']));
    const screen = await renderScreen('HR7', 'test:list');
    await screen.press('Next profile');
    expect(mockReplace).toHaveBeenLastCalledWith(...step('HR8', 'next'));
    await screen.press('Previous profile');
    expect(mockReplace).toHaveBeenLastCalledWith(...step('HR6', 'previous'));
  });

  test('Previous is not shown on the first profile', async () => {
    register(list(['HR7', 'HR8']));
    const screen = await renderScreen('HR7', 'test:list');
    expect(() => screen.find('Previous profile')).toThrow();
    expect(screen.find('Next profile')).toBeTruthy();
  });

  test('wait out of reach until the photo has scrolled away, then stay', async () => {
    register(list(['HR6', 'HR7', 'HR8']));
    const screen = await renderScreen('HR7', 'test:list');
    const scrollView = () =>
      screen.root.find(
        n =>
          n.type === 'RCTScrollView' && typeof n.props.onScroll === 'function',
      );
    const reach = () => {
      const row = screen.root.find(
        n =>
          typeof n.type === 'string' &&
          n.props.testID === 'profile-step-buttons',
      );
      return [row.props.pointerEvents, row.props.importantForAccessibility];
    };
    const hidden = ['none', 'no-hide-descendants'];
    const shown = ['box-none', 'auto'];
    const scrollTo = y =>
      act(() =>
        scrollView().props.onScroll({ nativeEvent: { contentOffset: { y } } }),
      );
    const profileScroll = screen.root.find(
      n =>
        typeof n.props.onContentSizeChange === 'function' && n.props.onLayout,
    );
    act(() =>
      profileScroll.props.onLayout({
        nativeEvent: { layout: { height: 700 } },
      }),
    );
    const resize = size =>
      act(() =>
        screen.root
          .find(
            n =>
              typeof n.props.onContentSizeChange === 'function' &&
              n.props.onLayout,
          )
          .props.onContentSizeChange(400, size),
      );
    resize(2000); // the photo is 560 of it (700 less the 140 peek)
    expect(reach()).toEqual(hidden);
    scrollTo(500);
    expect(reach()).toEqual(hidden);
    scrollTo(560);
    expect(reach()).toEqual(shown);
    scrollTo(0);
    expect(reach()).toEqual(shown);
  });

  test('Next still goes on after this member left the list', async () => {
    let ids = ['HR6', 'HR7', 'HR8'];
    register({ ids: () => ids, hasMore: () => false, loadMore: jest.fn() });
    const screen = await renderScreen('HR7', 'test:list');
    // An interest sent here drops the member from the Discover feed.
    ids = ['HR6', 'HR8'];
    await screen.press('Next profile');
    expect(mockReplace).toHaveBeenLastCalledWith(...step('HR8', 'next'));
    await screen.press('Previous profile');
    expect(mockReplace).toHaveBeenLastCalledWith(...step('HR6', 'previous'));
  });

  test('Next loads the next page at the end of the list', async () => {
    let ids = ['HR6', 'HR7'];
    let more = true;
    const loadMore = jest.fn(async () => {
      ids = [...ids, 'HR9'];
      more = false;
    });
    register({ ids: () => ids, hasMore: () => more, loadMore });
    const screen = await renderScreen('HR7', 'test:list');
    await screen.press('Next profile');
    expect(loadMore).toHaveBeenCalledTimes(1);
    expect(mockReplace).toHaveBeenLastCalledWith(...step('HR9', 'next'));
  });

  test('says when the list has no more profiles', async () => {
    register(list(['HR6', 'HR7']));
    const screen = await renderScreen('HR7', 'test:list');
    const ended = screen.find('No more profiles');
    expect(ended.props.accessibilityState.disabled).toBe(true);
    expect(() => screen.find('Next profile')).toThrow();
  });

  test('show without the interest button on a profile that failed to load', async () => {
    register(list(['HR7', 'HR8']));
    getMemberProfile.mockRejectedValueOnce({ message: 'Network error' });
    const screen = await renderScreen('HR7', 'test:list');
    expect(() => screen.find('Send Interest')).toThrow();
    await screen.press('Next profile');
    expect(mockReplace).toHaveBeenLastCalledWith(...step('HR8', 'next'));
  });
});

test('Profile Highlights shows when the member was last active', async () => {
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate(),
  )}`;
  getMemberProfile.mockResolvedValue({ ...member, last_active_date: today });
  const screen = await renderScreen();
  expect(screen.texts()).toContain('Active today');
  expect(
    screen.root.findAll(
      n => n.props.accessibilityLabel === 'Last seen: Active today',
    ).length,
  ).toBeGreaterThan(0);
});

test.each([null, '2020-01-01'])(
  'Profile Highlights shows no last seen for %s (none, or over a month)',
  async date => {
    getMemberProfile.mockResolvedValue({ ...member, last_active_date: date });
    const screen = await renderScreen();
    expect(screen.texts()).toContain('Profile Highlights');
    expect(screen.texts()).not.toContain('Active');
  },
);
