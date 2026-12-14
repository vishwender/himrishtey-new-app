import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { changePassword } from '../src/api/accountApi';
import ChangePasswordScreen from '../src/screens/account/ChangePasswordScreen';

jest.mock('../src/api/accountApi', () => ({ changePassword: jest.fn() }));

const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockGoBack }),
}));

const { act } = ReactTestRenderer;

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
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
        <ChangePasswordScreen />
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
  const input = label =>
    root.find(
      n =>
        n.props.accessibilityLabel === label &&
        typeof n.props.onChangeText === 'function',
    );
  const type = async (label, value) =>
    act(async () => input(label).props.onChangeText(value));
  const submit = async () =>
    act(async () =>
      root
        .find(
          n =>
            n.props.accessibilityRole === 'button' &&
            typeof n.props.onPress === 'function' &&
            n.findAll(
              t => t.type === 'Text' && t.props.children === 'Change Password',
            ).length,
        )
        .props.onPress(),
    );
  const fill = async (current, next, confirmation = next) => {
    await type('Current Password', current);
    await type('New Password', next);
    await type('Confirm New Password', confirmation);
  };
  return { texts, input, type, submit, fill };
}

test('checks the fields before sending', async () => {
  const screen = await render();
  await screen.submit();

  const text = screen.texts();
  expect(text).toContain('Enter your current password.');
  expect(text).toContain('Enter a new password.');
  expect(text).toContain('Re-enter your new password.');
  expect(changePassword).not.toHaveBeenCalled();

  // Typing in a field clears its error.
  await screen.type('Current Password', 'x');
  expect(screen.texts()).not.toContain('Enter your current password.');
  expect(screen.texts()).toContain('Enter a new password.');
});

test('a mismatched confirmation is not sent', async () => {
  const screen = await render();
  await screen.fill('oldpass', 'newpass1', 'newpass2');
  await screen.submit();

  expect(screen.texts()).toContain('Passwords do not match.');
  expect(changePassword).not.toHaveBeenCalled();
});

test('sends the change, clears the fields and goes back', async () => {
  changePassword.mockResolvedValue('Password changed successfully.');
  const screen = await render();
  await screen.fill('oldpass', 'newpass1');
  await screen.submit();

  expect(changePassword).toHaveBeenCalledWith({
    current_password: 'oldpass',
    new_password: 'newpass1',
    new_password_confirmation: 'newpass1',
  });
  expect(screen.input('Current Password').props.value).toBe('');
  expect(screen.input('New Password').props.value).toBe('');
  const [title, message, buttons] = Alert.alert.mock.calls[0];
  expect(title).toBe('Password changed');
  expect(message).toBe('Password changed successfully.');
  buttons[0].onPress();
  expect(mockGoBack).toHaveBeenCalled();
});

test('a wrong current password shows under that field', async () => {
  changePassword.mockRejectedValue({
    status: 422,
    message: 'Current password is incorrect.',
    fieldErrors: null,
  });
  const screen = await render();
  await screen.fill('wrong', 'newpass1');
  await screen.submit();

  expect(screen.input('Current Password').props.value).toBe('wrong');
  expect(screen.texts()).toContain('Current password is incorrect.');
  expect(Alert.alert).not.toHaveBeenCalled();
});

test("the API's field errors show under their fields", async () => {
  changePassword.mockRejectedValue({
    status: 422,
    message: 'The given data was invalid.',
    fieldErrors: {
      new_password: ['The new password field must be at least 6 characters.'],
    },
  });
  const screen = await render();
  await screen.fill('oldpass', 'newpass1');
  await screen.submit();

  const text = screen.texts();
  expect(text).toContain(
    'The new password field must be at least 6 characters.',
  );
  expect(text).not.toContain('The given data was invalid.');
});

test('other failures show above the button', async () => {
  changePassword.mockRejectedValue({ status: 500, message: 'Server error.' });
  const screen = await render();
  await screen.fill('oldpass', 'newpass1');
  await screen.submit();

  expect(screen.texts()).toContain('Server error.');
});
