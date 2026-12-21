import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';

import createTestQueryClient from '../jest/queryClient';

import {
  getDeletionRequests,
  requestAccountDeletion,
} from '../src/api/accountApi';
import DeleteAccountScreen from '../src/screens/account/DeleteAccountScreen';

jest.mock('../src/api/accountApi', () => ({
  getDeletionRequests: jest.fn(),
  requestAccountDeletion: jest.fn(),
}));

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, profile_id: 'HR1' } }),
}));
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
    useFocusEffect: effect => useEffect(effect, [effect]),
  };
});

const { act } = ReactTestRenderer;

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  getDeletionRequests.mockResolvedValue([]);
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
          <DeleteAccountScreen />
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
  const press = async node => act(async () => node.props.onPress());
  const byLabel = (role, label) =>
    root.find(
      n =>
        n.props.accessibilityRole === role &&
        n.props.accessibilityLabel === label &&
        typeof n.props.onPress === 'function',
    );
  const submitButton = () =>
    root.find(
      n =>
        n.props.accessibilityRole === 'button' &&
        typeof n.props.onPress === 'function' &&
        n.findAll(
          t =>
            t.type === 'Text' &&
            t.props.children === 'Request Account Deletion',
        ).length,
    );
  const checkbox = () =>
    root.find(
      n =>
        n.props.accessibilityRole === 'checkbox' &&
        typeof n.props.onPress === 'function',
    );
  return { root, texts, press, byLabel, submitButton, checkbox };
}

async function answerAlert(text) {
  const options = Alert.alert.mock.calls.at(-1)[2];
  await act(async () => options.find(b => b.text === text).onPress());
}

test('shows the form when nothing is pending; checks before sending', async () => {
  const screen = await render();
  expect(getDeletionRequests).toHaveBeenCalledTimes(1);
  expect(screen.texts()).toContain('Before you continue');

  await screen.press(screen.submitButton());
  const text = screen.texts();
  expect(text).toContain('Please select your reason for leaving.');
  expect(text).toContain('Please confirm that you want to request deletion.');
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(requestAccountDeletion).not.toHaveBeenCalled();
});

test('sends the picked reason after a confirmation and shows it pending', async () => {
  requestAccountDeletion.mockResolvedValue({
    id: 5,
    status: 0,
    date: '2026-12-14 10:00:00',
    reason: 'Privacy concerns',
  });
  const screen = await render();

  await screen.press(screen.byLabel('radio', 'Privacy concerns'));
  await screen.press(screen.checkbox());
  await screen.press(screen.submitButton());

  expect(Alert.alert.mock.calls[0][0]).toBe('Request account deletion?');
  expect(requestAccountDeletion).not.toHaveBeenCalled();
  await answerAlert('Submit Request');

  expect(requestAccountDeletion).toHaveBeenCalledWith('Privacy concerns');
  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Request submitted',
    'Your account deletion request has been submitted.',
  );
  const text = screen.texts();
  expect(text).toContain('Request pending');
  expect(text).toContain('#5');
  expect(text).toContain('14 Dec 2026, 10:00 AM');
  expect(text).not.toContain('Before you continue');
});

test('Other sends the typed details', async () => {
  requestAccountDeletion.mockResolvedValue({ id: 6, status: 0 });
  const screen = await render();

  await screen.press(screen.byLabel('radio', 'Other'));
  const input = screen.root.find(
    n =>
      n.props.accessibilityLabel === 'Additional details (optional)' &&
      typeof n.props.onChangeText === 'function',
  );
  await act(async () => input.props.onChangeText('  Moving abroad '));
  await screen.press(screen.checkbox());
  await screen.press(screen.submitButton());
  await answerAlert('Submit Request');

  expect(requestAccountDeletion).toHaveBeenCalledWith('Moving abroad');
});

test('a pending request shows instead of the form', async () => {
  getDeletionRequests.mockResolvedValue([
    {
      id: 8,
      status: 0,
      date: '2026-12-01 09:30:00',
      reason: 'Found a partner',
    },
    { id: 2, status: 2, date: '2026-01-01 09:30:00', reason: null },
  ]);
  const screen = await render();
  const text = screen.texts();

  expect(text).toContain('Request pending');
  expect(text).toContain('#8');
  expect(text).toContain('Found a partner');
  expect(text).not.toContain('Why are you leaving?');
});

test('an earlier request shows above the form with its status', async () => {
  getDeletionRequests.mockResolvedValue([
    { id: 2, status: 2, date: '2026-01-01 09:30:00', reason: null },
  ]);
  const screen = await render();
  const text = screen.texts();

  expect(text).toContain('Previous request');
  expect(text).toContain('Rejected');
  expect(text).toContain('Why are you leaving?');
});

test('a 409 reloads and shows the pending request', async () => {
  requestAccountDeletion.mockRejectedValue({
    status: 409,
    message: 'You already have a pending profile deletion request.',
  });
  const screen = await render();
  getDeletionRequests.mockResolvedValue([{ id: 4, status: 0 }]);

  await screen.press(screen.byLabel('radio', 'Found a partner'));
  await screen.press(screen.checkbox());
  await screen.press(screen.submitButton());
  await answerAlert('Submit Request');

  expect(Alert.alert).toHaveBeenLastCalledWith(
    'Request already pending',
    'You already have a pending profile deletion request.',
  );
  expect(getDeletionRequests).toHaveBeenCalledTimes(2);
  expect(screen.texts()).toContain('#4');
});

test('other failures show the message above the button', async () => {
  requestAccountDeletion.mockRejectedValue({
    status: 500,
    message: 'Server error.',
  });
  const screen = await render();

  await screen.press(screen.byLabel('radio', 'Found a partner'));
  await screen.press(screen.checkbox());
  await screen.press(screen.submitButton());
  await answerAlert('Submit Request');

  expect(screen.texts()).toContain('Server error.');
  expect(screen.texts()).toContain('Why are you leaving?');
});

test('a failed load offers Retry', async () => {
  getDeletionRequests.mockRejectedValueOnce({ message: 'Network down.' });
  const screen = await render();
  expect(screen.texts()).toContain('Network down.');

  const retry = screen.root.find(
    n =>
      n.props.accessibilityRole === 'button' &&
      typeof n.props.onPress === 'function' &&
      n.findAll(t => t.type === 'Text' && t.props.children === 'Retry').length,
  );
  await screen.press(retry);
  expect(getDeletionRequests).toHaveBeenCalledTimes(2);
  expect(screen.texts()).toContain('Why are you leaving?');
});
