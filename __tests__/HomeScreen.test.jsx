import React from 'react';
import {
  AccessibilityInfo,
  Alert,
  Animated,
  FlatList,
  PixelRatio,
  StyleSheet,
} from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { profileList } from '../src/services/profileQueue';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  addShortlist,
  getDiscoverProfiles,
  sendInterest,
} from '../src/api/discoverApi';
import { cancelInterest, removeShortlist } from '../src/api/memberApi';
import { TAP_ANIMATION_TIME } from '../src/components/tapMotion';
import { QueryClientProvider } from '@tanstack/react-query';
import createTestQueryClient from '../jest/queryClient';
import HomeScreen from '../src/screens/home/HomeScreen';
import { queryKeys } from '../src/query/keys';

jest.mock('../src/api/discoverApi', () => ({
  getDiscoverProfiles: jest.fn(),
  sendInterest: jest.fn(),
  addShortlist: jest.fn(),
}));
jest.mock('../src/api/memberApi', () => ({
  cancelInterest: jest.fn(),
  removeShortlist: jest.fn(),
}));

const mockNavigate = jest.fn();
const mockSetOptions = jest.fn();
jest.mock('@react-navigation/native', () => {
  const navigation = {
    navigate: (...args) => mockNavigate(...args),
    setOptions: (...args) => mockSetOptions(...args),
  };
  return { useNavigation: () => navigation };
});

const mockSignOut = jest.fn();
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 100, full_name: 'Me', profile_id: 'HR1', plan_id: '0' },
    signOut: mockSignOut,
  }),
}));

const { act } = ReactTestRenderer;

const member = (id, extra = {}) => ({
  id,
  profile_id: `HR${id}`,
  full_name: `Member ${id}`,
  age: 25,
  is_shortlisted: false,
  interest_status: null,
  ...extra,
});

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  // Remove animations on: an acted-on card goes at once, without waiting for
  // its button's tap animation (tested on its own below).
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

// The last render's cache; `storeRelation` acts like the member profile's
// mutations, which store the change there.
let client;
const storeRelation = (otherId, kind, value) =>
  act(async () =>
    client.setQueryData(queryKeys.memberRelation(100, otherId, kind), value),
  );

async function renderScreen() {
  let renderer;
  // A fresh cache per test (see ActivitiesScreens.test.jsx).
  client = createTestQueryClient();
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <SafeAreaProvider>
          <HomeScreen />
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
  const pressables = (role, label) =>
    root.findAll(
      n =>
        n.props.accessibilityRole === role &&
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === label ||
          n.findAll(t => t.type === 'Text' && t.props.children === label)
            .length > 0),
    );
  const press = async (role, label, index = 0) => {
    await act(async () => pressables(role, label)[index].props.onPress());
  };
  const list = () => root.findByType(FlatList);
  return { root, texts, pressables, press, list };
}

test('each swipe moves exactly one card, in whole pixels', async () => {
  // A phone's density, where most heights are not whole dp.
  const density = 2.625;
  const get = jest.spyOn(PixelRatio, 'get').mockReturnValue(density);
  const round = jest
    .spyOn(PixelRatio, 'roundToNearestPixel')
    .mockImplementation(dp => Math.round(dp * density) / density);
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1)],
    nextCursor: null,
  });
  const screen = await renderScreen();
  for (let pixels = 990; pixels < 1030; pixels += 1) {
    // As Android sends it: a 32-bit number, a hair above or below.
    const height = Math.fround(pixels / density);
    await act(async () =>
      screen.list().props.onLayout({ nativeEvent: { layout: { height } } }),
    );
    const { pagingEnabled, snapToInterval, renderItem } = screen.list().props;
    const slot = renderItem({ item: member(1) }).props.step;
    // Paging moves by the list's height, so a slot must be exactly that tall
    // (and snapToInterval would replace paging).
    expect(pagingEnabled).toBe(true);
    expect(snapToInterval).toBeUndefined();
    expect(Math.round(slot * density)).toBe(pixels);
  }
  get.mockRestore();
  round.mockRestore();
});

test('loads Matches first and shows each card with its match badge', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [
      member(1, {
        match_percentage: 91,
        city_living_in: 'Shimla',
        state_living_in: 'HP',
      }),
      member(2, { is_shortlisted: true }),
    ],
    nextCursor: null,
  });
  const screen = await renderScreen();

  expect(getDiscoverProfiles).toHaveBeenCalledWith({
    section: 'matches',
    perPage: 10,
    cursor: null,
  });
  const text = screen.texts();
  expect(text).toContain(
    'Matches for You | Ranked by your partner preferences and your city',
  );
  expect(text).toContain('Member 1, 25');
  expect(
    screen.root.findAll(n => n.props.accessibilityLabel === '91% match').length,
  ).toBeGreaterThan(0);
  expect(text).toContain('Shimla, HP');
  // Already shortlisted members are not shown.
  expect(text).not.toContain('Member 2');
  expect(text).toContain("You've viewed all available profiles.");
});

test('switching category loads that section once', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1)],
    nextCursor: null,
  });
  const screen = await renderScreen();

  await screen.press('tab', 'Recent');
  expect(getDiscoverProfiles).toHaveBeenLastCalledWith(
    expect.objectContaining({ section: 'recently_joined' }),
  );
  expect(screen.texts()).toContain('Recently Joined | Newest members first');

  await screen.press('tab', 'Matches');
  await screen.press('tab', 'Recent');
  expect(getDiscoverProfiles).toHaveBeenCalledTimes(2);

  // The signed-in member here has no city.
  await screen.press('tab', 'Near Me');
  expect(screen.texts()).toContain(
    'Near Me | Members in your city, then nearby towns',
  );
});

test('loads the next page after the user scrolls to the end', async () => {
  getDiscoverProfiles
    .mockResolvedValueOnce({ profiles: [member(1)], nextCursor: 'c2' })
    .mockResolvedValueOnce({
      profiles: [member(1), member(2)],
      nextCursor: null,
    });
  const screen = await renderScreen();

  // Reaching the end without scrolling (short list on mount) does nothing.
  await act(async () => screen.list().props.onEndReached());
  expect(getDiscoverProfiles).toHaveBeenCalledTimes(1);

  await act(async () => {
    screen.list().props.onScrollBeginDrag();
    screen.list().props.onEndReached();
  });
  expect(getDiscoverProfiles).toHaveBeenLastCalledWith(
    expect.objectContaining({ section: 'matches', cursor: 'c2' }),
  );
  const text = screen.texts();
  expect(text).toContain('Member 2');
  expect(text.match(/Member 1,/g)).toHaveLength(1);
});

test('shows the error with Retry, which reloads', async () => {
  getDiscoverProfiles
    .mockRejectedValueOnce({ message: 'Unable to reach the server.' })
    .mockResolvedValueOnce({ profiles: [member(3)], nextCursor: null });
  const screen = await renderScreen();

  expect(screen.texts()).toContain('Unable to reach the server.');
  await screen.press('button', 'Retry');
  expect(screen.texts()).toContain('Member 3, 25');
});

test('sending an interest removes the member from every category', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1), member(2)],
    nextCursor: null,
  });
  sendInterest.mockResolvedValue({ id: 9, status: '0', sent: true });
  const screen = await renderScreen();
  await screen.press('tab', 'Recent');
  await screen.press('tab', 'Matches');

  await screen.press('button', 'Send Interest', 0);
  expect(sendInterest).toHaveBeenCalledWith(1);
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(screen.texts()).toContain('Interest sent');
  expect(screen.pressables('button', 'Undo')).toHaveLength(1);
  expect(screen.texts()).not.toContain('Member 1');

  await screen.press('tab', 'Recent');
  expect(screen.texts()).not.toContain('Member 1');
  expect(screen.texts()).toContain('Member 2');
});

test("with animations on, the card stays until its button's animation has played", async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(false);
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1), member(2)],
    nextCursor: null,
  });
  sendInterest.mockResolvedValue({ id: 9, status: '0', sent: true });
  const screen = await renderScreen();
  jest.useFakeTimers();
  try {
    await screen.press('button', 'Send Interest', 0);
    expect(sendInterest).toHaveBeenCalledWith(1);
    expect(screen.texts()).toContain('Member 1, 25');

    await act(async () => jest.advanceTimersByTime(TAP_ANIMATION_TIME));
    expect(screen.texts()).not.toContain('Member 1, 25');
    expect(screen.texts()).toContain('Interest sent');
  } finally {
    jest.useRealTimers();
  }
});

test('a failed interest keeps the card and shows the server message', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1)],
    nextCursor: null,
  });
  sendInterest.mockRejectedValue({
    message: 'Only active members can send interests.',
  });
  const screen = await renderScreen();

  await screen.press('button', 'Send Interest');
  expect(Alert.alert).toHaveBeenCalledWith(
    'Unable to send interest',
    'Only active members can send interests.',
  );
  expect(screen.texts()).toContain('Member 1, 25');
});

test('shortlisting removes the member and offers Undo', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1)],
    nextCursor: null,
  });
  addShortlist.mockResolvedValue({ shortlisted: true });
  const screen = await renderScreen();

  await screen.press('button', 'Shortlist');
  expect(addShortlist).toHaveBeenCalledWith(1);
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(screen.texts()).toContain('No profiles found');
  expect(screen.texts()).toContain(
    'Profile added to your Shortlisted profiles in Activities.',
  );
});

test('Undo after an interest cancels it and puts the card back in place', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1), member(2)],
    nextCursor: null,
  });
  sendInterest.mockResolvedValue({ id: 9, status: '0', sent: true });
  cancelInterest.mockResolvedValue(true);
  const screen = await renderScreen();

  await screen.press('button', 'Send Interest', 1);
  expect(sendInterest).toHaveBeenCalledWith(2);
  expect(screen.texts()).not.toContain('Member 2');

  await screen.press('button', 'Undo');
  expect(cancelInterest).toHaveBeenCalledWith(9);
  const text = screen.texts();
  expect(text.indexOf('Member 1')).toBeLessThan(text.indexOf('Member 2'));
  expect(text).not.toContain('Interest sent');
});

test('Undo after a shortlist removes it and puts the card back', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1)],
    nextCursor: null,
  });
  addShortlist.mockResolvedValue({ shortlisted: true });
  removeShortlist.mockResolvedValue(false);
  const screen = await renderScreen();

  await screen.press('button', 'Shortlist');
  await screen.press('button', 'Undo');
  expect(removeShortlist).toHaveBeenCalledWith(1);
  expect(screen.texts()).toContain('Member 1, 25');
});

test('a failed Undo keeps the card hidden and says so', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1)],
    nextCursor: null,
  });
  sendInterest.mockResolvedValue({ id: 9, status: '0', sent: true });
  cancelInterest.mockRejectedValue({ message: 'Server error.' });
  const screen = await renderScreen();

  await screen.press('button', 'Send Interest');
  await screen.press('button', 'Undo');
  expect(Alert.alert).toHaveBeenCalledWith('Unable to undo', 'Server error.');
  expect(screen.texts()).not.toContain('Member 1');
  expect(screen.pressables('button', 'Undo')).toHaveLength(0);
});

test('an interest that is not pending offers no Undo', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1)],
    nextCursor: null,
  });
  sendInterest.mockResolvedValue({ id: 9, status: '1', sent: true });
  const screen = await renderScreen();

  await screen.press('button', 'Send Interest');
  expect(screen.texts()).toContain('Interest sent');
  expect(screen.pressables('button', 'Undo')).toHaveLength(0);
});

test('the Undo bar goes after a few seconds', async () => {
  jest.useFakeTimers();
  try {
    getDiscoverProfiles.mockResolvedValue({
      profiles: [member(1)],
      nextCursor: null,
    });
    addShortlist.mockResolvedValue({ shortlisted: true });
    const screen = await renderScreen();

    await screen.press('button', 'Shortlist');
    expect(screen.texts()).toContain(
      'Profile added to your Shortlisted profiles in Activities.',
    );
    await act(async () => jest.advanceTimersByTime(6000));
    expect(screen.texts()).not.toContain(
      'Profile added to your Shortlisted profiles in Activities.',
    );
  } finally {
    jest.useRealTimers();
  }
});

test('the header has no Search button; the menu shows the plan', async () => {
  getDiscoverProfiles.mockResolvedValue({ profiles: [], nextCursor: null });
  const screen = await renderScreen();

  // The tab bar's Search tab is the only way to Search.
  expect(
    screen.root.findAll(n => n.props.accessibilityLabel === 'Search Profiles'),
  ).toHaveLength(0);

  await screen.press('button', 'Open profile menu');
  expect(screen.texts()).toContain('No plan');
  await screen.press('button', 'Settings');
  expect(mockNavigate).toHaveBeenCalledWith('Settings');
});

test('tapping a card opens the member profile', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1)],
    nextCursor: null,
  });
  const screen = await renderScreen();

  await screen.press('button', 'View profile of Member 1');
  expect(mockNavigate).toHaveBeenCalledWith('MemberProfile', {
    profileId: 'HR1',
    listKey: 'discover:matches',
  });
  // The open tab's feed is the Next button's list.
  expect(profileList('discover:matches').ids()).toEqual(['HR1']);
  expect(profileList('discover:matches').hasMore()).toBe(false);
});

test('an action on the profile view removes the card', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1), member(2)],
    nextCursor: null,
  });
  const screen = await renderScreen();

  await storeRelation(1, 'shortlist', true);
  expect(screen.texts()).not.toContain('Member 1');
  expect(screen.texts()).toContain('Member 2');
});

test('an interest cancelled on the profile view brings the card back', async () => {
  getDiscoverProfiles.mockResolvedValue({
    profiles: [member(1), member(2)],
    nextCursor: null,
  });
  const screen = await renderScreen();

  await storeRelation(1, 'interest', {
    sent: true,
    interest: { id: 3, status: '0' },
  });
  expect(screen.texts()).not.toContain('Member 1');
  await storeRelation(1, 'interest', { sent: false, interest: null });
  const text = screen.texts();
  expect(text.indexOf('Member 1')).toBeLessThan(text.indexOf('Member 2'));
});

test('pull to refresh starts the tab again from its first page', async () => {
  getDiscoverProfiles
    .mockResolvedValueOnce({ profiles: [member(1)], nextCursor: 'c2' })
    .mockResolvedValueOnce({ profiles: [member(2)], nextCursor: 'c3' });
  const screen = await renderScreen();
  await act(async () => {
    screen.list().props.onScrollBeginDrag();
    screen.list().props.onEndReached();
  });
  expect(screen.texts()).toContain('Member 2');

  getDiscoverProfiles.mockClear();
  getDiscoverProfiles.mockResolvedValueOnce({
    profiles: [member(3)],
    nextCursor: 'c2',
  });
  await act(async () => screen.list().props.refreshControl.props.onRefresh());
  expect(getDiscoverProfiles.mock.calls.map(call => call[0].cursor)).toEqual([
    null,
  ]);
  expect(screen.texts()).toContain('Member 3');
  expect(screen.texts()).not.toContain('Member 2');
});

describe('the heading and the tab bar while scrolling', () => {
  // Jest has no native driver to read the list's offset, so do it here.
  let event;
  beforeEach(() => {
    event = jest
      .spyOn(Animated, 'event')
      .mockImplementation(([mapping], { listener }) => scrolled => {
        const { y } = scrolled.nativeEvent.contentOffset;
        mapping.nativeEvent.contentOffset.y.setValue(y);
        listener(scrolled);
      });
  });
  afterEach(() => event.mockRestore());

  // The feed area is 610 dp tall under the tabs (a 600 dp list), and the
  // heading 90, 10 of them the space above the card that is always there.
  const openFeed = async (profiles = [member(1), member(2), member(3)]) => {
    getDiscoverProfiles.mockResolvedValue({
      profiles,
      nextCursor: null,
    });
    const screen = await renderScreen();
    const layout = height => ({ nativeEvent: { layout: { height } } });
    await act(async () => {
      screen.list().props.onLayout(layout(600));
      screen.root
        .findAll(n => n.props.testID === 'discover-heading')[0]
        .props.onLayout(layout(90));
    });
    const scrollTo = y =>
      act(async () =>
        screen.list().props.onScroll({ nativeEvent: { contentOffset: { y } } }),
      );
    const card = () =>
      screen.list().props.renderItem({ item: member(1) }).props;
    const progress = () => card().inset.progress.__getValue();
    const hidden = () => progress() === 1;
    // [scroll step, card height, room left for the heading]
    const size = () => [card().step, card().height, card().inset.space];
    // How far down the tab bar has slid, and its height.
    const tabBar = () => {
      const style = StyleSheet.flatten(
        mockSetOptions.mock.calls.at(-1)[0].tabBarStyle,
      );
      return {
        down: style.transform[0].translateY.__getValue(),
        height: style.height,
      };
    };
    return { ...screen, scrollTo, card, size, progress, hidden, tabBar };
  };

  test('hides on scrolling down and returns on scrolling up, without resizing a card', async () => {
    const screen = await openFeed();
    expect(screen.hidden()).toBe(false);
    expect(screen.size()).toEqual([600, 592, 80]);
    const before = screen.card();

    // With the finger, gone once the card is halfway.
    await screen.scrollTo(150);
    expect(screen.progress()).toBeCloseTo(0.5);
    await screen.scrollTo(300);
    expect(screen.hidden()).toBe(true);
    await screen.scrollTo(600);
    expect(screen.hidden()).toBe(true);
    await screen.scrollTo(1200);
    expect(screen.hidden()).toBe(true);
    expect(screen.size()).toEqual([600, 592, 80]);

    await screen.scrollTo(900);
    expect(screen.hidden()).toBe(true);
    await screen.scrollTo(750);
    expect(screen.progress()).toBeCloseTo(0.5);
    await screen.scrollTo(600);
    expect(screen.progress()).toBe(0);
    // The same props throughout, so no card is drawn again while scrolling.
    expect(screen.card().inset).toBe(before.inset);
    expect(screen.card().actions).toBe(before.actions);
  });

  test('a drag that springs back leaves them as they were', async () => {
    const screen = await openFeed();
    // Hidden, then a little way on, or back, and home again.
    for (const y of [600, 1200, 1300, 1200, 1100, 1200]) {
      await screen.scrollTo(y);
    }
    expect(screen.hidden()).toBe(true);
    // Shown, then the same.
    for (const y of [900, 600, 500, 600, 700, 600]) {
      await screen.scrollTo(y);
    }
    expect(screen.progress()).toBe(0);
  });

  test('shows again at the top and on another category', async () => {
    const screen = await openFeed();
    await screen.scrollTo(1200);
    await screen.scrollTo(0);
    expect(screen.progress()).toBe(0);

    await screen.scrollTo(600);
    expect(screen.hidden()).toBe(true);
    await screen.press('tab', 'Recent');
    expect(screen.hidden()).toBe(false);
  });

  test('the tab bar slides away and back with the heading, setting no options', async () => {
    const screen = await openFeed();
    expect(screen.tabBar()).toEqual({ down: 0, height: 57 });
    // Room for the bar at the bottom of each card.
    expect(screen.card().inset.bottom).toBe(57);
    const calls = mockSetOptions.mock.calls.length;

    await screen.scrollTo(600);
    expect(screen.tabBar().down).toBeGreaterThan(screen.tabBar().height);
    await screen.scrollTo(0);
    expect(screen.tabBar().down).toBe(0);
    await screen.scrollTo(1200);
    await screen.press('tab', 'Recent');
    expect(screen.tabBar().down).toBe(0);
    expect(mockSetOptions).toHaveBeenCalledTimes(calls);
  });

  test('both come back, and stay, once one card is left', async () => {
    const screen = await openFeed([member(1), member(2)]);
    await screen.scrollTo(600);
    expect(screen.hidden()).toBe(true);

    await storeRelation(2, 'shortlist', true);
    expect(screen.texts()).not.toContain('Member 2');
    expect(screen.hidden()).toBe(false);
    expect(screen.tabBar().down).toBe(0);
    await screen.scrollTo(100);
    expect(screen.tabBar().down).toBe(0);
  });
});
