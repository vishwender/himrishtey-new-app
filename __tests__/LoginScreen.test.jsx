import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { login, requestLoginOtp, verifyLoginOtp } from '../src/api/authApi';
import AppTextInput from '../src/components/AppTextInput';
import LoginScreen from '../src/screens/auth/LoginScreen';

jest.mock('../src/api/authApi', () => ({
  login: jest.fn(),
  requestLoginOtp: jest.fn(),
  verifyLoginOtp: jest.fn(),
}));

const mockSignIn = jest.fn();
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ signIn: mockSignIn }),
}));

const { act } = ReactTestRenderer;

// The error an AppTextInput shows under itself (undefined when none).
const fieldError = (root, label) =>
  root.find(n => n.type === AppTextInput && n.props.label === label).props
    .error;

// The resend countdown uses timers; keep them fake and unmount after each
// test so nothing ticks after the test has finished.
let mounted;
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockSignIn.mockResolvedValue();
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
  jest.useRealTimers();
});

async function renderScreen() {
  const navigation = { navigate: jest.fn() };
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider>
        <LoginScreen navigation={navigation} />
      </SafeAreaProvider>,
    );
  });
  mounted = renderer;
  const root = renderer.root;
  const texts = () =>
    root
      .findAll(n => n.type === 'Text')
      .map(n => [].concat(n.props.children).join(''))
      .join(' ');
  const inputs = label =>
    root.findAll(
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
    act(async () => inputs(label)[0].props.onChangeText(value));
  const press = title => act(async () => button(title).props.onPress());
  return { navigation, texts, inputs, type, press };
}

function apiError(message, status, data = {}) {
  return { message, status, fieldErrors: {}, original: { response: { data } } };
}

test('password login still signs in', async () => {
  login.mockResolvedValue({ token: 't', member: { id: 1 } });
  const s = await renderScreen();

  await s.type('Email, mobile or profile ID', 'HR123');
  await s.type('Password', 'secret');
  await s.press('Log in');

  expect(login).toHaveBeenCalledWith('HR123', 'secret');
  expect(mockSignIn).toHaveBeenCalledWith('t', { id: 1 });
});

test('OTP mode hides the password and keeps the identifier', async () => {
  const s = await renderScreen();
  await s.type('Email, mobile or profile ID', '9876543210');
  await s.press('OTP');

  expect(s.inputs('Password')).toHaveLength(0);
  expect(s.texts()).not.toContain('Forgot password?');
  expect(s.inputs('Email, mobile or profile ID')[0].props.value).toBe(
    '9876543210',
  );
});

test('logs in with an OTP', async () => {
  requestLoginOtp.mockResolvedValue({
    challenge_id: 'c1',
    mobile_number: '******3210',
  });
  verifyLoginOtp.mockResolvedValue({ token: 't', member: { id: 2 } });
  const s = await renderScreen();

  await s.press('OTP');
  await s.type('Email, mobile or profile ID', ' 9876543210 ');
  await s.press('Send OTP');
  expect(requestLoginOtp).toHaveBeenCalledWith(' 9876543210 ');
  expect(s.texts()).toContain('******3210');
  expect(s.texts()).toContain('Resend OTP in 30s');

  await s.type('OTP', '12a34');
  await s.press('Verify & log in');
  expect(verifyLoginOtp).toHaveBeenCalledWith('c1', '1234');
  expect(mockSignIn).toHaveBeenCalledWith('t', { id: 2 });
});

test('a wrong OTP shows the attempts left', async () => {
  requestLoginOtp.mockResolvedValue({ challenge_id: 'c1', mobile_number: 'x' });
  verifyLoginOtp.mockRejectedValue(
    apiError('The OTP is invalid.', 422, { attempts_remaining: 3 }),
  );
  const s = await renderScreen();

  await s.press('OTP');
  await s.type('Email, mobile or profile ID', 'HR123');
  await s.press('Send OTP');
  await s.type('OTP', '0000');
  await s.press('Verify & log in');

  expect(s.texts()).toContain('The OTP is invalid. (3 attempts left)');
  expect(s.texts()).not.toContain('Start again');
  expect(mockSignIn).not.toHaveBeenCalled();
});

test('an expired OTP offers to start again', async () => {
  requestLoginOtp.mockResolvedValue({ challenge_id: 'c1', mobile_number: 'x' });
  verifyLoginOtp.mockRejectedValue(
    apiError('The OTP challenge is invalid or has expired.', 422),
  );
  const s = await renderScreen();

  await s.press('OTP');
  await s.type('Email, mobile or profile ID', 'HR123');
  await s.press('Send OTP');
  await s.type('OTP', '1234');
  await s.press('Verify & log in');
  await s.press('Start again');

  expect(s.inputs('OTP')).toHaveLength(0);
  expect(s.inputs('Email, mobile or profile ID')[0].props.value).toBe('HR123');
});

test('asks for an identifier before sending an OTP', async () => {
  const s = await renderScreen();
  await s.press('OTP');
  await s.press('Send OTP');

  expect(requestLoginOtp).not.toHaveBeenCalled();
  expect(s.texts()).toContain('Enter your email, mobile number or profile ID.');
});

test('Need help? opens Help & Support', async () => {
  const screen = await renderScreen();
  await screen.press('Need help?');
  expect(screen.navigation.navigate).toHaveBeenCalledWith('Help');
});

test('shows the border band at the bottom (the header has the top one)', async () => {
  await renderScreen();
  expect(
    mounted.root.findAll(
      n => n.type === 'View' && n.props.testID === 'border-band',
    ),
  ).toHaveLength(1);
});

test('empty fields are marked under each field, and typing clears them', async () => {
  const s = await renderScreen();
  await s.press('Log in');
  const root = mounted.root;

  expect(login).not.toHaveBeenCalled();
  expect(fieldError(root, 'Email, mobile or profile ID')).toBe(
    'Enter your email, mobile number or profile ID.',
  );
  expect(fieldError(root, 'Password')).toBe('Enter your password.');

  await s.type('Email, mobile or profile ID', 'HR123');
  expect(fieldError(root, 'Email, mobile or profile ID')).toBeUndefined();
  expect(fieldError(root, 'Password')).toBe('Enter your password.');
});

test('a wrong OTP is shown under the OTP field', async () => {
  requestLoginOtp.mockResolvedValue({ challenge_id: 'c1', mobile_number: 'x' });
  verifyLoginOtp.mockRejectedValue(
    apiError('The OTP is invalid.', 422, { attempts_remaining: 2 }),
  );
  const s = await renderScreen();
  await s.press('OTP');
  await s.type('Email, mobile or profile ID', 'HR123');
  await s.press('Send OTP');

  await s.press('Verify & log in');
  expect(fieldError(mounted.root, 'OTP')).toBe('Enter the 4-digit OTP.');

  await s.type('OTP', '0000');
  await s.press('Verify & log in');
  expect(fieldError(mounted.root, 'OTP')).toBe(
    'The OTP is invalid. (2 attempts left)',
  );
});

test('a server error that is not about one field stays above the button', async () => {
  login.mockRejectedValue(apiError('Invalid login credentials.', 401));
  const s = await renderScreen();
  await s.type('Email, mobile or profile ID', 'HR123');
  await s.type('Password', 'wrong1');
  await s.press('Log in');

  expect(s.texts()).toContain('Invalid login credentials.');
  expect(fieldError(mounted.root, 'Password')).toBeUndefined();
});
