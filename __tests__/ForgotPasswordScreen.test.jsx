import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  requestPasswordResetOtp,
  resetPassword,
  verifyPasswordResetOtp,
} from '../src/api/authApi';
import AppTextInput from '../src/components/AppTextInput';
import ForgotPasswordScreen from '../src/screens/auth/ForgotPasswordScreen';

jest.mock('../src/api/authApi', () => ({
  requestPasswordResetOtp: jest.fn(),
  verifyPasswordResetOtp: jest.fn(),
  resetPassword: jest.fn(),
}));

const { act } = ReactTestRenderer;

// The error an AppTextInput shows under itself (undefined when none).
const fieldError = (root, label) =>
  root.find(n => n.type === AppTextInput && n.props.label === label).props
    .error;

// The resend countdown uses timers; keep them fake and unmount after each
// test so nothing ticks after the test has finished.
let mounted;
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
  jest.useRealTimers();
});

async function renderScreen() {
  const navigation = { navigate: jest.fn(), popTo: jest.fn() };
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider>
        <ForgotPasswordScreen navigation={navigation} />
      </SafeAreaProvider>,
    );
  });
  mounted = renderer;
  const root = renderer.root;
  const texts = () =>
    root
      .findAll(n => n.type === 'Text')
      .map(n => [].concat(n.props.children).join(''));
  const input = label =>
    root.find(
      n => n.type === 'TextInput' && n.props.accessibilityLabel === label,
    );
  const button = title =>
    root.find(
      n =>
        n.props.accessibilityRole === 'button' &&
        n.findAll(t => t.type === 'Text' && t.props.children === title).length >
          0 &&
        typeof n.props.onPress === 'function',
    );
  const type = (label, value) =>
    act(async () => input(label).props.onChangeText(value));
  const press = title => act(async () => button(title).props.onPress());
  return { navigation, texts, type, press };
}

beforeEach(() => jest.clearAllMocks());

test('walks through mobile, OTP and new password', async () => {
  requestPasswordResetOtp.mockResolvedValue({
    challenge_id: 'c1',
    mobile_number: '******3210',
  });
  verifyPasswordResetOtp.mockResolvedValue({ reset_token: 'r1' });
  resetPassword.mockResolvedValue(
    'Password reset successfully. Please log in again.',
  );
  const s = await renderScreen();

  await s.type('Mobile number', '98765 43210');
  await s.press('Send OTP');
  expect(requestPasswordResetOtp).toHaveBeenCalledWith('9876543210');
  expect(s.texts().join(' ')).toContain('******3210');

  await s.type('OTP', '1234');
  await s.press('Verify OTP');
  expect(verifyPasswordResetOtp).toHaveBeenCalledWith('c1', '1234');

  await s.type('New password', 'newpass123');
  await s.type('Confirm new password', 'newpass123');
  await s.press('Reset password');
  expect(resetPassword).toHaveBeenCalledWith('r1', 'newpass123', 'newpass123');
  expect(s.texts()).toContain('Password changed');

  await s.press('Back to log in');
  expect(s.navigation.popTo).toHaveBeenCalledWith('Login');
});

test('rejects an invalid mobile number without calling the API', async () => {
  const s = await renderScreen();
  await s.type('Mobile number', '12345');
  await s.press('Send OTP');
  expect(requestPasswordResetOtp).not.toHaveBeenCalled();
  expect(s.texts()).toContain('Enter your 10-digit registered mobile number.');
});

test('shows attempts left after a wrong OTP', async () => {
  requestPasswordResetOtp.mockResolvedValue({
    challenge_id: 'c1',
    mobile_number: 'x',
  });
  verifyPasswordResetOtp.mockRejectedValue({
    message: 'The OTP is incorrect.',
    fieldErrors: {},
    original: { response: { data: { attempts_remaining: 3 } } },
  });
  const s = await renderScreen();
  await s.type('Mobile number', '9876543210');
  await s.press('Send OTP');
  await s.type('OTP', '0000');
  await s.press('Verify OTP');
  expect(s.texts()).toContain('The OTP is incorrect. (3 attempts left)');
});

test('requires matching passwords', async () => {
  requestPasswordResetOtp.mockResolvedValue({
    challenge_id: 'c1',
    mobile_number: 'x',
  });
  verifyPasswordResetOtp.mockResolvedValue({ reset_token: 'r1' });
  const s = await renderScreen();
  await s.type('Mobile number', '9876543210');
  await s.press('Send OTP');
  await s.type('OTP', '1234');
  await s.press('Verify OTP');
  await s.type('New password', 'newpass123');
  await s.type('Confirm new password', 'different1');
  await s.press('Reset password');
  expect(resetPassword).not.toHaveBeenCalled();
  expect(s.texts()).toContain('Passwords do not match.');
});

test('accepts a 6-character password but not 5', async () => {
  requestPasswordResetOtp.mockResolvedValue({
    challenge_id: 'c1',
    mobile_number: 'x',
  });
  verifyPasswordResetOtp.mockResolvedValue({ reset_token: 'r1' });
  resetPassword.mockResolvedValue('Password reset successfully.');
  const s = await renderScreen();
  await s.type('Mobile number', '9876543210');
  await s.press('Send OTP');
  await s.type('OTP', '1234');
  await s.press('Verify OTP');
  expect(s.texts().join(' ')).toContain('Use at least 6 characters.');

  await s.type('New password', 'abc12');
  await s.type('Confirm new password', 'abc12');
  await s.press('Reset password');
  expect(resetPassword).not.toHaveBeenCalled();
  expect(s.texts()).toContain('Password must be at least 6 characters.');

  await s.type('New password', 'abc123');
  await s.type('Confirm new password', 'abc123');
  await s.press('Reset password');
  expect(resetPassword).toHaveBeenCalledWith('r1', 'abc123', 'abc123');
});

test('each check is shown under its own field', async () => {
  requestPasswordResetOtp.mockResolvedValue({
    challenge_id: 'c1',
    mobile_number: 'x',
  });
  verifyPasswordResetOtp.mockResolvedValue({ reset_token: 'r1' });
  const s = await renderScreen();

  await s.type('Mobile number', '12345');
  await s.press('Send OTP');
  expect(fieldError(mounted.root, 'Mobile number')).toBe(
    'Enter your 10-digit registered mobile number.',
  );
  await s.type('Mobile number', '9876543210');
  expect(fieldError(mounted.root, 'Mobile number')).toBeUndefined();

  await s.press('Send OTP');
  await s.type('OTP', '1234');
  await s.press('Verify OTP');
  await s.type('New password', 'abc123');
  await s.type('Confirm new password', 'abc124');
  await s.press('Reset password');
  expect(fieldError(mounted.root, 'Confirm new password')).toBe(
    'Passwords do not match.',
  );
  expect(fieldError(mounted.root, 'New password')).toBeUndefined();
});
