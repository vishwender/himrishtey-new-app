import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';

import createTestQueryClient from '../jest/queryClient';

import { getProfileVisibility, setProfileHidden } from '../src/api/accountApi';
import ProfileVisibilityScreen from '../src/screens/account/ProfileVisibilityScreen';

jest.mock('../src/api/accountApi', () => ({
  getProfileVisibility: jest.fn(),
  setProfileHidden: jest.fn(),
}));

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, profile_id: 'HR1' } }),
}));
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return { useFocusEffect: effect => useEffect(effect, [effect]) };
});

const { act } = ReactTestRenderer;

const VISIBLE = {
  is_hidden: false,
  is_active: true,
  is_visible: true,
  hidden_date: '',
};
const HIDDEN = {
  is_hidden: true,
  is_active: true,
  is_visible: false,
  hidden_date: '2026-12-14 11:00:00',
};

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  getProfileVisibility.mockResolvedValue(VISIBLE);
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
          <ProfileVisibilityScreen />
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
  const option = title =>
    root.find(
      n =>
        n.props.accessibilityRole === 'radio' &&
        n.props.accessibilityLabel === title &&
        typeof n.props.onPress === 'function',
    );
  const press = async title => act(async () => option(title).props.onPress());
  return { root, texts, option, press };
}

async function answerAlert(text) {
  const options = Alert.alert.mock.calls.at(-1)[2];
  await act(async () => options.find(b => b.text === text).onPress());
}

test('shows the current state with the matching option selected', async () => {
  const screen = await render();

  expect(getProfileVisibility).toHaveBeenCalledTimes(1);
  expect(screen.texts()).toContain('Visible');
  expect(
    screen.option('Profile Visible').props.accessibilityState.checked,
  ).toBe(true);
  expect(
    screen.option('Hide My Profile').props.accessibilityState.checked,
  ).toBe(false);
});

test('choosing the selected option does nothing', async () => {
  const screen = await render();
  await screen.press('Profile Visible');
  expect(Alert.alert).not.toHaveBeenCalled();
});

test('hides after a confirmation and shows the new state', async () => {
  setProfileHidden.mockResolvedValue({
    message: 'Profile hidden successfully.',
    visibility: HIDDEN,
  });
  const screen = await render();

  await screen.press('Hide My Profile');
  expect(Alert.alert.mock.calls[0][0]).toBe('Hide profile?');
  expect(setProfileHidden).not.toHaveBeenCalled();
  await answerAlert('Hide Profile');

  expect(setProfileHidden).toHaveBeenCalledWith(true);
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Profile visibility updated',
    'Profile hidden successfully.',
  );
  expect(screen.texts()).toContain('Hidden since 14 Dec 2026');
  expect(
    screen.option('Hide My Profile').props.accessibilityState.checked,
  ).toBe(true);
});

test('shows a hidden profile again', async () => {
  getProfileVisibility.mockResolvedValue(HIDDEN);
  setProfileHidden.mockResolvedValue({
    message: 'Profile hiding removed successfully.',
    visibility: VISIBLE,
  });
  const screen = await render();

  await screen.press('Profile Visible');
  expect(Alert.alert.mock.calls[0][0]).toBe('Show profile?');
  await answerAlert('Show Profile');

  expect(setProfileHidden).toHaveBeenCalledWith(false);
  expect(
    screen.option('Profile Visible').props.accessibilityState.checked,
  ).toBe(true);
});

test('an inactive account says why it is not visible', async () => {
  getProfileVisibility.mockResolvedValue({
    ...VISIBLE,
    is_active: false,
    is_visible: false,
  });
  const screen = await render();
  expect(screen.texts()).toContain('Not visible (account inactive)');
});

test('a failed save keeps the state and shows the message', async () => {
  setProfileHidden.mockRejectedValue({ message: 'Server error.' });
  const screen = await render();

  await screen.press('Hide My Profile');
  await answerAlert('Hide Profile');

  expect(screen.texts()).toContain('Server error.');
  expect(
    screen.option('Profile Visible').props.accessibilityState.checked,
  ).toBe(true);
});

test('a failed load offers Retry', async () => {
  getProfileVisibility.mockRejectedValueOnce({ message: 'Network down.' });
  const screen = await render();
  expect(screen.texts()).toContain('Network down.');

  const retry = screen.root.find(
    n =>
      n.props.accessibilityRole === 'button' &&
      typeof n.props.onPress === 'function' &&
      n.findAll(t => t.type === 'Text' && t.props.children === 'Retry').length,
  );
  await act(async () => retry.props.onPress());
  expect(getProfileVisibility).toHaveBeenCalledTimes(2);
  expect(screen.texts()).toContain('Profile Visible');
});
