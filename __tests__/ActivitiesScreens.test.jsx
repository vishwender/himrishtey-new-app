import React from 'react';
import { ActivityIndicator, Alert, RefreshControl } from 'react-native';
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
import { queryKeys } from '../src/query/keys';
import { QueryClientProvider } from '@tanstack/react-query';
import createTestQueryClient from '../jest/queryClient';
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
    user: { id: 1, full_name: 'Me', profile_id: 'HR1' },
    signOut: jest.fn(),
  }),
}));

const mockNavigate = jest.fn();
// The latest focus effect, so a test can focus the screen again.
let mockFocusEffect = null;
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useNavigation: () => ({ navigate: mockNavigate }),
    // Runs like a mount effect: the screen counts as focused once.
    useFocusEffect: effect => {
      mockFocusEffect = effect;
      useEffect(effect, [effect]);
    },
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

// The last render's cache, and a relation the actions stored in it.
let client;
const relation = (otherId, kind) =>
  client.getQueryData(queryKeys.memberRelation(1, otherId, kind));

async function render(element) {
  let renderer;
  // A fresh cache per test; no retries, so a failure shows at once, and no
  // clean-up timer (gcTime), which would keep Jest running.
  client = createTestQueryClient();
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <SafeAreaProvider>{element}</SafeAreaProvider>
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
  test('shows the seven counts and opens each list', async () => {
    getActivityStats.mockResolvedValue({
      profile_views: 7,
      contacts_viewed: 2,
      liked_profiles: 4,
      liked_you: 3,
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
    await screen.press('button', 'Profiles I Liked, 4');
    expect(mockNavigate).toHaveBeenCalledWith('ActivityProfiles', {
      section: 'liked_profiles',
    });
    await screen.press('button', 'Liked You, 3');
    expect(mockNavigate).toHaveBeenCalledWith('ActivityProfiles', {
      section: 'liked_you',
    });
    // Likes received have the solid heart; likes given the outline one.
    const hearts = screen.root
      .findAll(n => n.type?.displayName === 'Heart')
      .map(n => n.props.fill);
    expect(hearts).toEqual([
      expect.stringMatching(/^#/),
      expect.stringMatching(/^rgba/),
    ]);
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

  test('coming back shows the counts at once and refreshes them', async () => {
    getActivityStats.mockResolvedValue({ profile_views: 7 });
    getReceivedInterests.mockResolvedValue([]);
    getSentInterests.mockResolvedValue([]);
    getShortlistCount.mockResolvedValue(5);
    const screen = await render(<ActivitiesScreen />);
    expect(screen.find('button', 'Profile Views, 7')).toHaveLength(1);

    let finish;
    getActivityStats.mockReturnValueOnce(
      new Promise(resolve => {
        finish = resolve;
      }),
    );
    await act(async () => mockFocusEffect());
    // The cached counts stay meanwhile: no spinners.
    expect(screen.find('button', 'Profile Views, 7')).toHaveLength(1);
    expect(screen.root.findAllByType(ActivityIndicator)).toHaveLength(0);

    await act(async () => finish({ profile_views: 9 }));
    expect(screen.find('button', 'Profile Views, 9')).toHaveLength(1);
  });

  test('coming back counts the cached totals up from 0 again', async () => {
    const { AccessibilityInfo, Animated } = require('react-native');
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(false);
    const timing = jest
      .spyOn(Animated, 'timing')
      .mockReturnValue({ start: jest.fn(), stop: jest.fn() });
    getActivityStats.mockResolvedValue({ profile_views: 7 });
    getReceivedInterests.mockResolvedValue([]);
    getSentInterests.mockResolvedValue([]);
    getShortlistCount.mockResolvedValue(5);
    await render(<ActivitiesScreen />);
    const toValues = () => timing.mock.calls.map(call => call[1].toValue);
    expect(toValues()).toContain(7);

    timing.mockClear();
    await act(async () => mockFocusEffect());
    expect(toValues()).toEqual(expect.arrayContaining([7, 5]));
    jest.restoreAllMocks();
  });

  test('a failed refresh keeps the counts and offers Retry', async () => {
    getActivityStats.mockResolvedValue({ profile_views: 7 });
    getReceivedInterests.mockResolvedValue([]);
    getSentInterests.mockResolvedValue([]);
    getShortlistCount.mockResolvedValue(5);
    const screen = await render(<ActivitiesScreen />);

    getActivityStats.mockRejectedValueOnce({ message: 'offline' });
    await act(async () => mockFocusEffect());
    expect(screen.find('button', 'Profile Views, 7')).toHaveLength(1);
    expect(screen.texts()).toContain('Some activity counts are unavailable.');

    getActivityStats.mockResolvedValueOnce({ profile_views: 8 });
    await screen.press('button', 'Retry');
    expect(screen.find('button', 'Profile Views, 8')).toHaveLength(1);
    expect(screen.texts()).not.toContain('unavailable');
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
  test('shows the loader, not the empty text, until the list loads', async () => {
    let answer;
    getDiscoverProfiles.mockReturnValueOnce(
      new Promise(resolve => {
        answer = resolve;
      }),
    );
    const screen = await render(
      <ActivityProfilesScreen route={{ params: { section: 'viewed_you' } }} />,
    );
    expect(screen.texts()).toContain('Loading profiles...');
    expect(screen.texts()).not.toContain('No one has viewed');

    await act(async () => answer({ profiles: [], nextCursor: null }));
    expect(screen.texts()).not.toContain('Loading profiles...');
    expect(screen.texts()).toContain('No one has viewed your profile yet.');
  });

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
    expect(screen.texts()).toContain('Profile Views');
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

  test('coming back reloads every page loaded, keeping the list meanwhile', async () => {
    getDiscoverProfiles
      .mockResolvedValueOnce({ profiles: [person(1)], nextCursor: 'c2' })
      .mockResolvedValueOnce({ profiles: [person(2)], nextCursor: 'c3' });
    const screen = await render(
      <ActivityProfilesScreen route={{ params: { section: 'viewed_you' } }} />,
    );
    await screen.press('button', 'Load more');
    expect(screen.texts()).toContain('Member 2');

    let finishFirst;
    getDiscoverProfiles
      .mockReturnValueOnce(
        new Promise(resolve => {
          finishFirst = resolve;
        }),
      )
      .mockResolvedValueOnce({ profiles: [person(2)], nextCursor: 'c3' });
    getDiscoverProfiles.mockClear();
    await act(async () => mockFocusEffect());
    // Still on screen while it reloads.
    expect(screen.texts()).toContain('Member 1');
    expect(screen.texts()).toContain('Member 2');

    // Member 1 has gone meanwhile; both pages come again.
    await act(async () =>
      finishFirst({ profiles: [person(3)], nextCursor: 'c2' }),
    );
    expect(getDiscoverProfiles.mock.calls.map(call => call[0].cursor)).toEqual([
      null,
      'c2',
    ]);
    expect(screen.texts()).not.toContain('Member 1');
    expect(screen.texts()).toContain('Member 3');
    expect(screen.texts()).toContain('Member 2');
    expect(screen.find('button', 'Load more')).toHaveLength(1);
  });

  test('pull to refresh starts again from the first page', async () => {
    getDiscoverProfiles
      .mockResolvedValueOnce({ profiles: [person(1)], nextCursor: 'c2' })
      .mockResolvedValueOnce({ profiles: [person(2)], nextCursor: 'c3' });
    const screen = await render(
      <ActivityProfilesScreen route={{ params: { section: 'viewed_you' } }} />,
    );
    await screen.press('button', 'Load more');
    expect(screen.texts()).toContain('Member 2');

    getDiscoverProfiles.mockClear();
    getDiscoverProfiles.mockResolvedValueOnce({
      profiles: [person(1)],
      nextCursor: 'c2',
    });
    await act(async () =>
      screen.root.findByType(RefreshControl).props.onRefresh(),
    );
    expect(getDiscoverProfiles.mock.calls.map(call => call[0].cursor)).toEqual([
      null,
    ]);
    expect(screen.texts()).toContain('Member 1');
    expect(screen.texts()).not.toContain('Member 2');
  });

  test('a failed reload on coming back keeps the list', async () => {
    getDiscoverProfiles.mockResolvedValueOnce({
      profiles: [person(1)],
      nextCursor: null,
    });
    const screen = await render(
      <ActivityProfilesScreen route={{ params: { section: 'viewed_you' } }} />,
    );
    getDiscoverProfiles.mockRejectedValueOnce({ message: 'Offline.' });
    await act(async () => mockFocusEffect());
    expect(screen.texts()).toContain('Member 1');
    expect(screen.texts()).toContain('Offline.');

    // Retry repeats the reload.
    getDiscoverProfiles.mockResolvedValueOnce({
      profiles: [person(1), person(4)],
      nextCursor: null,
    });
    await screen.press('button', 'Retry');
    expect(getDiscoverProfiles).toHaveBeenLastCalledWith({
      section: 'viewed_you',
      cursor: null,
    });
    expect(screen.texts()).toContain('Member 4');
    expect(screen.texts()).not.toContain('Offline.');
  });

  test("cards show the API's state and toggle it", async () => {
    getDiscoverProfiles.mockResolvedValue({
      profiles: [
        { ...person(1), interest_status: null, is_shortlisted: false },
        {
          ...person(2),
          interest_status: '0',
          interest_id: 7,
          is_shortlisted: true,
        },
        {
          ...person(3),
          interest_status: '1',
          interest_id: 8,
          is_shortlisted: false,
        },
      ],
      nextCursor: null,
    });
    sendInterest.mockResolvedValue({ sent: true, id: 5, status: '0' });
    addShortlist.mockResolvedValue({ shortlisted: true });
    cancelInterest.mockResolvedValue(true);
    removeShortlist.mockResolvedValue(false);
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

    // Stored for every screen (Discover, Search, the profile).
    expect(relation(1, 'interest')).toEqual({
      sent: true,
      interest: { id: 5, status: '0' },
    });
    expect(relation(2, 'interest')).toEqual({ sent: false, interest: null });
    expect(relation(2, 'shortlist')).toBe(false);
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
    const screen = await render(
      <InterestsScreen route={{ params: { direction: 'sent' } }} />,
    );

    expect(screen.texts()).toContain('Interests Sent');
    await screen.press('button', 'Cancel Interest');
    await screen.answer('Yes');
    expect(cancelInterest).toHaveBeenCalledWith(5);
    expect(relation(9, 'interest')).toEqual({ sent: false, interest: null });
    expect(screen.texts()).toContain('No pending interests');
  });

  test('a cancelled interest updates the Activities count too (shared cache)', async () => {
    getActivityStats.mockResolvedValue({});
    getReceivedInterests.mockResolvedValue([]);
    getSentInterests.mockResolvedValue([interest(5, '0', 9)]);
    getShortlistCount.mockResolvedValue(0);
    cancelInterest.mockResolvedValue(true);
    const screen = await render(
      <>
        <ActivitiesScreen />
        <InterestsScreen route={{ params: { direction: 'sent' } }} />
      </>,
    );
    expect(screen.find('button', 'Interests Sent, 1')).toHaveLength(1);
    // Both read the same list: it was fetched once.
    expect(getSentInterests).toHaveBeenCalledTimes(1);

    await screen.press('button', 'Cancel Interest');
    await screen.answer('Yes');
    expect(screen.find('button', 'Interests Sent, 0')).toHaveLength(1);
  });

  test('a pending interest shows the paper plane, turned down when received', async () => {
    const icons = async direction => {
      const getter =
        direction === 'sent' ? getSentInterests : getReceivedInterests;
      getter.mockResolvedValueOnce([interest(1, '0')]);
      const screen = await render(
        <InterestsScreen route={{ params: { direction } }} />,
      );
      const icon = screen.root.find(n => n.type?.displayName === 'Send');
      const turn = icon.parent.props.style?.transform?.[0]?.rotate;
      expect(screen.root.findAll(n => n.type?.displayName === 'Heart')).toEqual(
        [],
      );
      act(() => mounted.unmount());
      mounted = null;
      return turn;
    };
    expect(await icons('received')).toBe('180deg');
    expect(await icons('sent')).toBeUndefined();
  });

  test('coming back reloads in place, without the full-screen spinner', async () => {
    getSentInterests.mockResolvedValueOnce([interest(1, '0')]);
    const screen = await render(
      <InterestsScreen route={{ params: { direction: 'sent' } }} />,
    );
    expect(screen.texts()).toContain('Member 1');

    let finish;
    getSentInterests.mockReturnValueOnce(
      new Promise(resolve => {
        finish = resolve;
      }),
    );
    await act(async () => mockFocusEffect());
    expect(screen.texts()).not.toContain('Loading interests...');
    expect(screen.texts()).toContain('Member 1');

    await act(async () => finish([interest(1, '0'), interest(2, '0')]));
    expect(screen.texts()).toContain('Member 2');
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
