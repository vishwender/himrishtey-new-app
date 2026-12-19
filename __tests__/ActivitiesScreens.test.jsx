import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { profileList } from '../src/services/profileQueue';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  acceptInterest,
  getActivityStats,
  getReceivedInterests,
  getSentInterests,
  getShortlistCount,
  rejectInterest,
} from '../src/api/activityApi';
import {
  addShortlist,
  getDiscoverProfiles,
  sendInterest,
} from '../src/api/discoverApi';
import { cancelInterest, removeShortlist } from '../src/api/memberApi';
import { subscribeMemberActed } from '../src/services/memberEvents';
import ActivitiesScreen from '../src/screens/activities/ActivitiesScreen';
import ActivityProfilesScreen from '../src/screens/activities/ActivityProfilesScreen';
import InterestsScreen from '../src/screens/activities/InterestsScreen';

jest.mock('../src/api/activityApi', () => ({
  getActivityStats: jest.fn(),
  getReceivedInterests: jest.fn(),
  getSentInterests: jest.fn(),
  getShortlistCount: jest.fn(),
  acceptInterest: jest.fn(),
  rejectInterest: jest.fn(),
}));
jest.mock('../src/api/discoverApi', () => ({
  getDiscoverProfiles: jest.fn(),
  sendInterest: jest.fn(),
  addShortlist: jest.fn(),
}));
jest.mock('../src/api/memberApi', () => ({
  cancelInterest: jest.fn(),
  removeShortlist: jest.fn(),
}));

// The tab header (AppHeader) reads the signed-in member.
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { full_name: 'Me', profile_id: 'HR1' },
    signOut: jest.fn(),
  }),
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

const person = id => ({
  id,
  profile_id: `HR${id}`,
  full_name: `Member ${id}`,
  city_living_in: 'Shimla',
});
const interest = (id, status, memberId = id) => ({
  id,
  status,
  profile_id: memberId,
  received_at: '2026-12-01 10:00:00',
  member: person(memberId),
});

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

async function render(element) {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider>{element}</SafeAreaProvider>,
    );
  });
  mounted = renderer;
  const root = renderer.root;
  const texts = () =>
    root
      .findAll(n => n.type === 'Text')
      .map(n => [].concat(n.props.children).join(''))
      .join(' | ');
  const find = (role, label) =>
    root.findAll(
      n =>
        n.props.accessibilityRole === role &&
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === label ||
          n.findAll(t => t.type === 'Text' && t.props.children === label)
            .length > 0),
    );
  const press = async (role, label, index = 0) => {
    await act(async () => find(role, label)[index].props.onPress());
  };
  // Presses a button of the last Alert.alert call.
  const answer = async text => {
    const buttons = Alert.alert.mock.calls.at(-1)[2];
    await act(async () => buttons.find(b => b.text === text).onPress());
  };
  return { root, texts, find, press, answer };
}

describe('ActivitiesScreen', () => {
  test('shows the six counts and opens each list', async () => {
    getActivityStats.mockResolvedValue({
      profile_views: 7,
      contacts_viewed: 2,
      liked_profiles: 4,
    });
    getReceivedInterests.mockResolvedValue([
      interest(1, '0'),
      interest(2, '1'),
    ]);
    getSentInterests.mockResolvedValue([interest(3, '0')]);
    getShortlistCount.mockResolvedValue(5);
    const screen = await render(<ActivitiesScreen />);

    expect(screen.find('button', 'Profile Views, 7')).toHaveLength(1);
    expect(screen.find('button', 'Interests Received, 2')).toHaveLength(1);
    expect(screen.find('button', 'Shortlisted, 5')).toHaveLength(1);

    expect(screen.find('button', 'Contacts Viewed, 2')).toHaveLength(1);
    expect(screen.texts()).toContain('Interests & Matches');
    await screen.press('button', 'Interests Sent, 1');
    expect(mockNavigate).toHaveBeenCalledWith('ActivityInterests', {
      direction: 'sent',
    });
    await screen.press('button', 'Likes, 4');
    expect(mockNavigate).toHaveBeenCalledWith('ActivityProfiles', {
      section: 'liked_profiles',
    });
  });

  test('counts each total up from 0, or shows it at once with Remove animations on', async () => {
    const { AccessibilityInfo, Animated } = require('react-native');
    const reduce = jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(false);
    // Holds the count-up, so its start can be seen.
    const timing = jest
      .spyOn(Animated, 'timing')
      .mockReturnValue({ start: jest.fn(), stop: jest.fn() });
    getActivityStats.mockResolvedValue({
      profile_views: 7,
      contacts_viewed: 2,
      liked_profiles: 4,
    });
    getReceivedInterests.mockResolvedValue([]);
    getSentInterests.mockResolvedValue([]);
    getShortlistCount.mockResolvedValue(5);
    let screen = await render(<ActivitiesScreen />);
    expect(timing).toHaveBeenCalled();
    expect(timing.mock.calls.map(call => call[1].toValue)).toEqual(
      expect.arrayContaining([7, 2, 4, 5]),
    );
    expect(screen.texts().split(' | ')).not.toContain('7');
    expect(screen.texts().split(' | ')).toContain('0');
    act(() => mounted.unmount());
    mounted = null;

    reduce.mockResolvedValue(true);
    timing.mockClear();
    screen = await render(<ActivitiesScreen />);
    expect(timing).not.toHaveBeenCalled();
    expect(screen.texts().split(' | ')).toContain('7');
    jest.restoreAllMocks();
  });

  test('keeps loaded counts and offers Retry when some fail', async () => {
    getActivityStats.mockRejectedValue({ message: 'offline' });
    getReceivedInterests.mockResolvedValue([]);
    getSentInterests.mockResolvedValue([]);
    getShortlistCount.mockResolvedValue(0);
    const screen = await render(<ActivitiesScreen />);

    expect(screen.texts()).toContain('Some activity counts are unavailable.');
    expect(screen.find('button', 'Profile Views')).toHaveLength(1);
    expect(screen.find('button', 'Interests Received, 0')).toHaveLength(1);

    getActivityStats.mockResolvedValue({ profile_views: 1 });
    await screen.press('button', 'Retry');
    expect(screen.find('button', 'Profile Views, 1')).toHaveLength(1);
    expect(screen.texts()).not.toContain('unavailable');
  });
});

describe('ActivityProfilesScreen', () => {
  test('lists a section, loads more and opens a profile', async () => {
    getDiscoverProfiles
      .mockResolvedValueOnce({ profiles: [person(1)], nextCursor: 'c2' })
      .mockResolvedValueOnce({ profiles: [person(2)], nextCursor: null });
    const screen = await render(
      <ActivityProfilesScreen route={{ params: { section: 'viewed_you' } }} />,
    );

    expect(getDiscoverProfiles).toHaveBeenCalledWith({
      section: 'viewed_you',
      cursor: null,
    });
    expect(screen.texts()).toContain('Viewed My Profile');
    expect(screen.texts()).toContain('Viewed your profile');

    await screen.press('button', 'Load more');
    expect(getDiscoverProfiles).toHaveBeenLastCalledWith({
      section: 'viewed_you',
      cursor: 'c2',
    });
    expect(screen.texts()).toContain('Member 2');
    expect(screen.find('button', 'Load more')).toHaveLength(0);

    await screen.press('button', 'View profile of Member 1');
    expect(mockNavigate).toHaveBeenCalledWith('MemberProfile', {
      profileId: 'HR1',
      listKey: 'activity:viewed_you',
    });
    // The list is the Next button's list.
    expect(profileList('activity:viewed_you').ids()).toEqual(['HR1', 'HR2']);
    expect(profileList('activity:viewed_you').hasMore()).toBe(false);
  });

  test("cards show the API's state and toggle it", async () => {
    getDiscoverProfiles.mockResolvedValue({
      profiles: [
        { ...person(1), interest_status: null, is_shortlisted: false },
        { ...person(2), interest_status: '0', interest_id: 7, is_shortlisted: true },
        { ...person(3), interest_status: '1', interest_id: 8, is_shortlisted: false },
      ],
      nextCursor: null,
    });
    sendInterest.mockResolvedValue({ sent: true, id: 5, status: '0' });
    addShortlist.mockResolvedValue({ shortlisted: true });
    cancelInterest.mockResolvedValue(true);
    removeShortlist.mockResolvedValue(false);
    const events = [];
    const unsubscribe = subscribeMemberActed(e => events.push(e));
    const screen = await render(
      <ActivityProfilesScreen route={{ params: { section: 'viewed_you' } }} />,
    );

    expect(screen.find('button', 'Send Interest')).toHaveLength(1);
    expect(screen.find('button', 'Cancel Interest')).toHaveLength(1);
    const accepted = screen.root.findAll(
      n =>
        n.props.accessibilityRole === 'button' &&
        n.props.accessibilityState?.disabled === true &&
        n.findAll(t => t.type === 'Text' && t.props.children === 'Accepted')
          .length,
    );
    expect(accepted.length).toBeGreaterThan(0);
    expect(screen.find('button', 'Shortlisted')).toHaveLength(1);

    await screen.press('button', 'Send Interest');
    expect(sendInterest).toHaveBeenCalledWith(1);
    expect(screen.find('button', 'Cancel Interest')).toHaveLength(2);

    // Member 2's pending interest, by the API's interest_id.
    await screen.press('button', 'Cancel Interest', 1);
    await screen.answer('Cancel Interest');
    expect(cancelInterest).toHaveBeenCalledWith(7);

    await screen.press('button', 'Shortlisted');
    expect(removeShortlist).toHaveBeenCalledWith(2);
    expect(screen.find('button', 'Shortlisted')).toHaveLength(0);
    // Removing outside the Shortlisted list keeps the card.
    expect(screen.texts()).toContain('Member 2');

    expect(events).toEqual([
      { memberId: '1', acted: true },
      { memberId: '2', acted: false },
      { memberId: '2', acted: false },
    ]);
    unsubscribe();
  });

  test('Shortlisted list: Remove asks, then drops the card', async () => {
    getDiscoverProfiles.mockResolvedValue({
      profiles: [
        { ...person(1), is_shortlisted: true },
        { ...person(2), is_shortlisted: true },
      ],
      nextCursor: null,
    });
    removeShortlist.mockResolvedValue(false);
    const screen = await render(
      <ActivityProfilesScreen route={{ params: { section: 'shortlisted' } }} />,
    );

    expect(screen.find('button', 'Remove')).toHaveLength(2);
    await screen.press('button', 'Remove', 0);
    expect(Alert.alert.mock.calls[0][0]).toBe('Remove from shortlist?');
    expect(removeShortlist).not.toHaveBeenCalled();
    await screen.answer('Remove');

    expect(removeShortlist).toHaveBeenCalledWith(1);
    expect(screen.texts()).not.toContain('Member 1');
    expect(screen.texts()).toContain('Member 2');
  });

  test('a failed Remove keeps the card and shows the message', async () => {
    getDiscoverProfiles.mockResolvedValue({
      profiles: [{ ...person(1), is_shortlisted: true }],
      nextCursor: null,
    });
    removeShortlist.mockRejectedValue({ message: 'Server error.' });
    const screen = await render(
      <ActivityProfilesScreen route={{ params: { section: 'shortlisted' } }} />,
    );

    await screen.press('button', 'Remove');
    await screen.answer('Remove');
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Unable to remove',
      'Server error.',
    );
    expect(screen.texts()).toContain('Member 1');
  });

  test('shows the empty message', async () => {
    getDiscoverProfiles.mockResolvedValue({ profiles: [], nextCursor: null });
    const screen = await render(
      <ActivityProfilesScreen route={{ params: { section: 'shortlisted' } }} />,
    );
    expect(screen.texts()).toContain(
      'You have not shortlisted any profiles yet.',
    );
  });
});

describe('InterestsScreen', () => {
  test('received: status tabs, accept after confirming', async () => {
    getReceivedInterests.mockResolvedValue([
      interest(1, '0'),
      interest(2, '0'),
      interest(3, '1'),
    ]);
    acceptInterest.mockResolvedValue({ id: 1, status: '1' });
    const screen = await render(
      <InterestsScreen route={{ params: { direction: 'received' } }} />,
    );

    expect(screen.texts()).toContain('Interests Received');
    expect(screen.texts()).toContain('Pending (2)');
    expect(screen.texts()).toContain('Member 1');
    expect(screen.texts()).not.toContain('Member 3');

    await screen.press('button', 'Accept', 0);
    expect(acceptInterest).not.toHaveBeenCalled();
    await screen.answer('Yes');
    expect(acceptInterest).toHaveBeenCalledWith(1);
    expect(screen.texts()).not.toContain('Member 1');
    expect(screen.texts()).toContain('Accepted (2)');

    await screen.press('tab', 'Accepted');
    expect(screen.texts()).toContain('Member 1');
    expect(screen.texts()).toContain('Member 3');
    // Next on the profile goes through the open tab only.
    expect(profileList('interests:received').ids()).toEqual(['HR1', 'HR3']);
    await screen.press('button', 'View profile of Member 3');
    expect(mockNavigate).toHaveBeenCalledWith('MemberProfile', {
      profileId: 'HR3',
      listKey: 'interests:received',
    });
  });

  test('received: reject failure shows the message and keeps the card', async () => {
    getReceivedInterests.mockResolvedValue([interest(1, '0')]);
    rejectInterest.mockRejectedValue({
      message: 'An accepted interest cannot be rejected.',
    });
    const screen = await render(
      <InterestsScreen route={{ params: { direction: 'received' } }} />,
    );

    await screen.press('button', 'Reject');
    await screen.answer('Yes');
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Action failed',
      'An accepted interest cannot be rejected.',
    );
    expect(screen.texts()).toContain('Member 1');
  });

  test('sent: cancel removes the interest and tells Discover', async () => {
    getSentInterests.mockResolvedValue([interest(5, '0', 9)]);
    cancelInterest.mockResolvedValue(true);
    const events = [];
    const unsubscribe = subscribeMemberActed(e => events.push(e));
    const screen = await render(
      <InterestsScreen route={{ params: { direction: 'sent' } }} />,
    );

    expect(screen.texts()).toContain('Interests Sent');
    await screen.press('button', 'Cancel interest');
    await screen.answer('Yes');
    expect(cancelInterest).toHaveBeenCalledWith(5);
    expect(events).toEqual([{ memberId: '9', acted: false }]);
    expect(screen.texts()).toContain('No pending interests');
    unsubscribe();
  });

  test('shows the load error with Retry', async () => {
    getSentInterests
      .mockRejectedValueOnce({ message: 'Unable to reach the server.' })
      .mockResolvedValueOnce([interest(1, '0')]);
    const screen = await render(
      <InterestsScreen route={{ params: { direction: 'sent' } }} />,
    );

    expect(screen.texts()).toContain('Unable to reach the server.');
    await screen.press('button', 'Retry');
    expect(screen.texts()).toContain('Member 1');
  });
});
