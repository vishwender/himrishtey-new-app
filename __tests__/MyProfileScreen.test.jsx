import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';

import createTestQueryClient from '../jest/queryClient';

import { getCurrentMember } from '../src/api/authApi';
import MyProfileScreen from '../src/screens/profile/MyProfileScreen';
import { ROW_OPEN_DELAY } from '../src/components/account/AccountRow';

jest.mock('../src/api/authApi', () => ({ getCurrentMember: jest.fn() }));

const mockUser = {
  id: 1,
  profile_id: 'HR1',
  full_name: 'Session Name',
  profile_completed: 40,
};
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser }),
}));

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
    useFocusEffect: effect => useEffect(effect, [effect]),
  };
});

const { act } = ReactTestRenderer;

const fresh = {
  ...mockUser,
  full_name: 'Fresh Name',
  age: 30,
  member_type: 'Verified',
  profile_completed: 78,
  city_living_in: 'Palampur',
  state_living_in: 'Himachal Pradesh',
  height: '5.7',
  education: 'MBA',
  occupation: 'Teacher',
  about_me: 'I like hills.',
  religion: 'Hindu',
  email: 'me@example.com',
};

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  getCurrentMember.mockResolvedValue(fresh);
  // Buttons act at once with Remove animations on; one test turns it off.
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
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
          <MyProfileScreen />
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
  return { root, texts };
}

test('shows the refreshed profile, summary and sections', async () => {
  const screen = await render();
  const text = screen.texts();

  expect(getCurrentMember).toHaveBeenCalledTimes(1);
  expect(text).toContain('Fresh Name, 30');
  // The icon next to the age (Profile Highlights has no pill).
  expect(
    screen.root.findAll(
      n =>
        typeof n.type === 'string' &&
        n.props.accessibilityLabel === 'Verified profile',
    ),
  ).toHaveLength(1);
  expect(text).toContain('HR1');
  // The profile ID is highlighted in Profile Highlights' title row, not a
  // badge on the photo.
  expect(
    screen.root.findAll(
      n =>
        typeof n.type === 'string' &&
        n.props.accessibilityLabel === 'Profile ID HR1',
    ),
  ).toHaveLength(1);
  expect(
    screen.root.findAll(n => n.type === 'Text' && n.props.children === 'HR1'),
  ).toHaveLength(1);

  expect(text).toContain('Palampur, Himachal Pradesh');
  expect(text).toContain('5 ft 7 in');
  expect(text).toContain('MBA');
  expect(text).toContain('I like hills.');
  expect(text).toContain('Hindu');
  expect(text).toContain('me@example.com');
  // Sections with nothing in them stay, saying so.
  expect(text).toContain('Family Details');
  expect(text).toContain('Not added yet.');
  // Laid out like the member profile: highlights, and no completion card.
  expect(text).not.toContain('Profile Completion');
  expect(text).not.toContain('78%');
  expect(text).toContain('Profile Highlights');
  expect(
    screen.root.findAll(
      n =>
        n.props.accessibilityLabel === 'Profession: Teacher' &&
        n.props.accessible,
    ).length,
  ).toBeGreaterThan(0);
  expect(
    screen.root.findAll(n => n.props.accessibilityRole === 'progressbar'),
  ).toHaveLength(0);
});

test('Go back on the photo leaves the screen', async () => {
  const screen = await render();
  const back = screen.root.find(
    n =>
      n.props.accessibilityLabel === 'Go back' &&
      typeof n.props.onPress === 'function',
  );
  await act(async () => back.props.onPress());
  expect(mockGoBack).toHaveBeenCalledTimes(1);
});

test('every form and the photo buttons open', async () => {
  const screen = await render();
  const soon = screen.root.findAll(
    n =>
      n.props.accessibilityHint === 'Coming soon' &&
      n.props.accessibilityRole === 'button' &&
      typeof n.props.accessibilityLabel === 'string',
  );
  expect(soon).toHaveLength(0);

  const contact = screen.root.find(
    n =>
      n.props.accessibilityLabel === 'Edit Contact Details' &&
      typeof n.props.onPress === 'function',
  );
  await act(async () => contact.props.onPress());
  expect(mockNavigate).toHaveBeenLastCalledWith('EditBasic');

  const edit = screen.root.find(
    n => n.props.title === 'Edit My Profile' && n.props.onPress,
  );
  expect(edit.props.disabled).toBeFalsy();
  await act(async () => edit.props.onPress());
  expect(mockNavigate).toHaveBeenLastCalledWith('EditProfile');

  const manage = screen.root.find(
    n => n.props.title === 'Manage Photos' && n.props.onPress,
  );
  expect(manage.props.disabled).toBeFalsy();
  await act(async () => manage.props.onPress());
  expect(mockNavigate).toHaveBeenLastCalledWith('MyPhotos');

  const camera = screen.root.find(
    n =>
      n.props.accessibilityLabel === 'Manage photos' &&
      typeof n.props.onPress === 'function',
  );
  await act(async () => camera.props.onPress());
  expect(mockNavigate).toHaveBeenLastCalledWith('MyPhotos');
});

test('with animations on, the pencil and Edit My Profile open once after the shake', async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(false);
  const screen = await render();
  const pencil = screen.root.find(
    n =>
      n.props.accessibilityLabel === 'Edit Contact Details' &&
      typeof n.props.onPress === 'function',
  );
  await act(async () => {
    pencil.props.onPress();
    pencil.props.onPress();
  });
  expect(mockNavigate).not.toHaveBeenCalled();
  await act(() => new Promise(r => setTimeout(r, ROW_OPEN_DELAY + 50)));
  expect(mockNavigate).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenLastCalledWith('EditBasic');

  // The button's own Pressable, which carries the delay.
  const edit = screen.root
    .find(n => n.props.title === 'Edit My Profile' && n.props.onPress)
    .find(n => n.props.accessibilityRole === 'button' && n.props.onPress);
  await act(async () => {
    edit.props.onPress();
    edit.props.onPress();
  });
  expect(mockNavigate).toHaveBeenCalledTimes(1);
  await act(() => new Promise(r => setTimeout(r, ROW_OPEN_DELAY + 50)));
  expect(mockNavigate).toHaveBeenCalledTimes(2);
  expect(mockNavigate).toHaveBeenLastCalledWith('EditProfile');
});

test('a failed refresh keeps the session details and offers Retry', async () => {
  getCurrentMember.mockRejectedValue({ message: 'Network error' });
  const screen = await render();
  expect(screen.texts()).toContain('Network error');
  expect(screen.texts()).toContain('Session Name');
  expect(screen.texts()).toContain('Location not specified');

  getCurrentMember.mockResolvedValue(fresh);
  const retry = screen.root.find(
    n =>
      n.props.accessibilityLabel === 'Retry loading your profile' &&
      typeof n.props.onPress === 'function',
  );
  await act(async () => retry.props.onPress());
  expect(screen.texts()).not.toContain('Network error');
  expect(screen.texts()).toContain('Fresh Name');
});

test('a profile for another member counts as failed', async () => {
  getCurrentMember.mockResolvedValue({ ...fresh, id: 2, full_name: 'Other' });
  const screen = await render();
  expect(screen.texts()).toContain('Unable to refresh your profile.');
  expect(screen.texts()).not.toContain('Other');
});
