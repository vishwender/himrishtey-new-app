import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

import { getCurrentMember } from '../src/api/authApi';
import { AuthProvider, useAuth } from '../src/context/AuthContext';

jest.mock('../src/api/authApi', () => ({
  login: jest.fn(),
  getCurrentMember: jest.fn(),
}));

const summary = { id: 1, profile_id: 'HIM1', full_name: 'Test' };

async function renderAuth() {
  let auth;
  function Probe() {
    auth = useAuth();
    return null;
  }
  await ReactTestRenderer.act(async () => {
    ReactTestRenderer.create(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
  });
  return () => auth;
}

beforeEach(() => jest.clearAllMocks());

test('signIn replaces the login summary with the full profile', async () => {
  const full = { ...summary, about_me: 'Hello' };
  getCurrentMember.mockResolvedValue(full);
  const auth = await renderAuth();

  await ReactTestRenderer.act(() => auth().signIn('token', summary));

  expect(getCurrentMember).toHaveBeenCalledTimes(1);
  expect(auth().user).toEqual(full);
});

test('signIn keeps the summary when the profile request fails', async () => {
  getCurrentMember.mockRejectedValue({ message: 'offline' });
  const auth = await renderAuth();

  await ReactTestRenderer.act(() => auth().signIn('token', summary));

  expect(auth().user).toEqual(summary);
});
