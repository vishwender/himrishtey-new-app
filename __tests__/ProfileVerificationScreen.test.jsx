import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';

import createTestQueryClient from '../jest/queryClient';

import { getCurrentMember } from '../src/api/authApi';
import {
  requestVerificationOtp,
  verifyMobileOtp,
} from '../src/api/verificationApi';
import ProfileVerificationScreen from '../src/screens/account/ProfileVerificationScreen';

jest.mock('../src/api/authApi', () => ({ getCurrentMember: jest.fn() }));
jest.mock('../src/api/verificationApi', () => ({
  requestVerificationOtp: jest.fn(),
  verifyMobileOtp: jest.fn(),
}));

const mockUpdateUser = jest.fn();
const mockUser = { id: 1, mobile_number: '9876543210', member_type: 'Free' };
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, updateUser: mockUpdateUser }),
}));

const { act } = ReactTestRenderer;

const CHALLENGE = {
  challenge_id: 'c'.repeat(64),
  expires_in: 300,
  mobile_number: '******3210',
};

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  getCurrentMember.mockResolvedValue({ ...mockUser });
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
          <ProfileVerificationScreen />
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
  const button = title =>
    root.find(
      n =>
        n.props.accessibilityRole === 'button' &&
        typeof n.props.onPress === 'function' &&
        n.findAll(t => t.type === 'Text' && t.props.children === title).length,
    );
  const press = async title => act(async () => button(title).props.onPress());
  const otpInput = () =>
    root.find(
      n =>
        n.props.accessibilityLabel === 'OTP' &&
        typeof n.props.onChangeText === 'function',
    );
  const typeOtp = async value =>
    act(async () => otpInput().props.onChangeText(value));
  return { root, texts, button, press, otpInput, typeOtp };
}

test('an already verified profile shows no form', async () => {
  getCurrentMember.mockResolvedValue({ ...mockUser, member_type: 'Verified' });
  const screen = await render();
  const text = screen.texts();

  expect(text).toContain('Profile verified');
  expect(text).toContain('9876543210');
  expect(text).not.toContain('Send Verification OTP');
});

test('sends a code, verifies it and updates the session', async () => {
  requestVerificationOtp.mockResolvedValue(CHALLENGE);
  verifyMobileOtp.mockResolvedValue({ member_type: 'Verified' });
  const screen = await render();
  expect(screen.texts()).not.toContain('Profile verified');

  await screen.press('Send Verification OTP');
  expect(screen.texts()).toContain(
    'We sent a 4-digit code to ******3210. It is valid for 5 minutes.',
  );
  expect(screen.texts()).toContain('Resend OTP in 30s');

  await screen.typeOtp('12a34');
  expect(screen.otpInput().props.value).toBe('1234');

  const fresh = { ...mockUser, member_type: 'Verified' };
  getCurrentMember.mockResolvedValue(fresh);
  await screen.press('Verify');

  expect(verifyMobileOtp).toHaveBeenCalledWith(CHALLENGE.challenge_id, '1234');
  expect(mockUpdateUser).toHaveBeenCalledWith(fresh);
  expect(screen.texts()).toContain('Profile verified');
  expect(
    screen.root.findAll(n => n.props.accessibilityLabel === 'OTP'),
  ).toHaveLength(0);
});

test('a short code is checked in the app', async () => {
  requestVerificationOtp.mockResolvedValue(CHALLENGE);
  const screen = await render();
  await screen.press('Send Verification OTP');
  await screen.typeOtp('12');
  await screen.press('Verify');

  expect(screen.texts()).toContain('Enter the 4-digit OTP.');
  expect(verifyMobileOtp).not.toHaveBeenCalled();
});

test('a wrong code shows under the field with the attempts left', async () => {
  requestVerificationOtp.mockResolvedValue(CHALLENGE);
  verifyMobileOtp.mockRejectedValue({
    status: 422,
    message: 'The OTP is invalid.',
    original: { response: { data: { attempts_remaining: 3 } } },
  });
  const screen = await render();
  await screen.press('Send Verification OTP');
  await screen.typeOtp('1111');
  await screen.press('Verify');

  expect(screen.otpInput().props.accessibilityLabel).toBe('OTP');
  expect(screen.texts()).toContain('The OTP is invalid. (3 attempts left)');
  expect(mockUpdateUser).not.toHaveBeenCalled();

  // Typing clears it.
  await screen.typeOtp('2');
  expect(screen.texts()).not.toContain('attempts left');
});

test('an expired challenge shows above the button', async () => {
  requestVerificationOtp.mockResolvedValue(CHALLENGE);
  verifyMobileOtp.mockRejectedValue({
    status: 422,
    message: 'The verification challenge is invalid or has expired.',
    original: { response: { data: {} } },
  });
  const screen = await render();
  await screen.press('Send Verification OTP');
  await screen.typeOtp('1111');
  await screen.press('Verify');

  expect(screen.texts()).toContain(
    'The verification challenge is invalid or has expired.',
  );
});

test('409 on sending means already verified', async () => {
  requestVerificationOtp.mockResolvedValue({ alreadyVerified: true });
  const fresh = { ...mockUser, member_type: 'Verified' };
  const screen = await render();
  getCurrentMember.mockResolvedValue(fresh);
  await screen.press('Send Verification OTP');

  expect(screen.texts()).toContain('Profile verified');
  expect(mockUpdateUser).toHaveBeenCalledWith(fresh);
});

test('a failed send shows the message', async () => {
  requestVerificationOtp.mockRejectedValue({
    status: 503,
    message: 'Unable to send the verification OTP. Please try again.',
  });
  const screen = await render();
  await screen.press('Send Verification OTP');

  expect(screen.texts()).toContain(
    'Unable to send the verification OTP. Please try again.',
  );
  expect(screen.button('Send Verification OTP')).toBeTruthy();
});

test('a failed profile read falls back to the session with Retry', async () => {
  getCurrentMember.mockRejectedValueOnce({ message: 'Network down.' });
  const screen = await render();

  expect(screen.texts()).toContain('Network down.');
  expect(screen.texts()).toContain('9876543210');
  await act(async () =>
    screen.root
      .find(n => n.props.accessibilityLabel === 'Retry checking your profile')
      .props.onPress(),
  );
  expect(getCurrentMember).toHaveBeenCalledTimes(2);
  expect(screen.texts()).not.toContain('Network down.');
});
