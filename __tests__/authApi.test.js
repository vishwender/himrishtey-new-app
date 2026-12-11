import api from '../src/api/client';
import {
  getCurrentMember,
  login,
  requestLoginOtp,
  requestPasswordResetOtp,
  resetPassword,
  verifyLoginOtp,
  verifyPasswordResetOtp,
} from '../src/api/authApi';

afterEach(() => jest.restoreAllMocks());

test('sends the app code on every request', () => {
  expect(api.defaults.headers['X-App-Code']).toBe('himrishtey');
});

test('login trims the identifier and unwraps the envelope', async () => {
  const data = { token: 'abc', member: { id: 1 } };
  const post = jest
    .spyOn(api, 'post')
    .mockResolvedValue({ data: { success: true, data } });
  await expect(login('  HR123 ', 'pw')).resolves.toEqual(data);
  expect(post).toHaveBeenCalledWith('auth/login', {
    login: 'HR123',
    password: 'pw',
  });
});

test('getCurrentMember reads data.member from /profile', async () => {
  const get = jest.spyOn(api, 'get').mockResolvedValue({
    data: { success: true, data: { member: { id: 7 } } },
  });
  await expect(getCurrentMember()).resolves.toEqual({ id: 7 });
  expect(get).toHaveBeenCalledWith('profile');
});

describe('login by OTP', () => {
  test('requests an OTP for the trimmed identifier', async () => {
    const data = {
      challenge_id: 'c',
      expires_in: 300,
      mobile_number: '******3210',
    };
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { data } });
    await expect(requestLoginOtp('  HR123 ')).resolves.toEqual(data);
    expect(post).toHaveBeenCalledWith('auth/login/otp/request', {
      login: 'HR123',
    });
  });

  test('verifies the OTP and returns the token payload', async () => {
    const data = { token: 'abc', member: { id: 1 } };
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { data } });
    await expect(verifyLoginOtp('c', '1234')).resolves.toEqual(data);
    expect(post).toHaveBeenCalledWith('auth/login/otp/verify', {
      challenge_id: 'c',
      otp: '1234',
    });
  });
});

describe('forgot password', () => {
  test('requests an OTP for the mobile number', async () => {
    const data = {
      challenge_id: 'c',
      expires_in: 300,
      mobile_number: '******3210',
    };
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { data } });
    await expect(requestPasswordResetOtp('9876543210')).resolves.toEqual(data);
    expect(post).toHaveBeenCalledWith('auth/forgot-password/otp/request', {
      mobile_number: '9876543210',
    });
  });

  test('verifies the OTP against the challenge', async () => {
    const post = jest
      .spyOn(api, 'post')
      .mockResolvedValue({ data: { data: { reset_token: 'r' } } });
    await expect(verifyPasswordResetOtp('c', '1234')).resolves.toEqual({
      reset_token: 'r',
    });
    expect(post).toHaveBeenCalledWith('auth/forgot-password/otp/verify', {
      challenge_id: 'c',
      otp: '1234',
    });
  });

  test('resets the password and returns the server message', async () => {
    const post = jest
      .spyOn(api, 'post')
      .mockResolvedValue({ data: { message: 'Password reset successfully.' } });
    await expect(resetPassword('r', 'secret123', 'secret123')).resolves.toBe(
      'Password reset successfully.',
    );
    expect(post).toHaveBeenCalledWith('auth/forgot-password/reset', {
      reset_token: 'r',
      password: 'secret123',
      password_confirmation: 'secret123',
    });
  });
});
