import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getCurrentMember } from '../src/api/authApi';
import MyProfileScreen from '../src/screens/profile/MyProfileScreen';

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
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useNavigation: () => ({ navigate: mockNavigate }),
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
        <MyProfileScreen />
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
  return { root, texts };
}

test('shows the refreshed profile, summary and sections', async () => {
  const screen = await render();
  const text = screen.texts();

  expect(getCurrentMember).toHaveBeenCalledTimes(1);
  expect(text).toContain('Fresh Name, 30');
  expect(text).toContain('Verified');
  expect(text).toContain('HR1');
  expect(text).toContain('Palampur, Himachal Pradesh');
  expect(text).toContain('5 ft 7 in');
  expect(text).toContain('MBA');
  expect(text).toContain('78%');
  expect(text).toContain('I like hills.');
  expect(text).toContain('Hindu');
  expect(text).toContain('me@example.com');
  // Sections with nothing in them stay, saying so.
  expect(text).toContain('Family Details');
  expect(text).toContain('Not added yet.');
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
