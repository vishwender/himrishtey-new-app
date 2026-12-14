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

test("updateUser takes a saved profile, only the signed-in member's", async () => {
  getCurrentMember.mockResolvedValue(summary);
  const auth = await renderAuth();
  await ReactTestRenderer.act(() => auth().signIn('token', summary));

  const saved = { ...summary, city_living_in: 'Palampur' };
  ReactTestRenderer.act(() => auth().updateUser(saved));
  expect(auth().user).toEqual(saved);

  // Another member's profile, or none, changes nothing.
  ReactTestRenderer.act(() => auth().updateUser({ id: 2, full_name: 'Other' }));
  ReactTestRenderer.act(() => auth().updateUser(null));
  expect(auth().user).toEqual(saved);
});

test('updateUser does nothing when signed out', async () => {
  const auth = await renderAuth();
  // The stored session from the tests above is restored first.
  await ReactTestRenderer.act(() => auth().signOut());
  ReactTestRenderer.act(() => auth().updateUser(summary));
  expect(auth().user).toBeNull();
});

test('signOut runs before-sign-out work first, even when it fails', async () => {
  getCurrentMember.mockResolvedValue(summary);
  const auth = await renderAuth();
  await ReactTestRenderer.act(() => auth().signIn('token', summary));

  const seen = [];
  const remove = auth().addBeforeSignOut(async () => {
    seen.push(auth().user ? 'signed in' : 'signed out');
  });
  auth().addBeforeSignOut(async () => {
    throw new Error('offline');
  });
  await ReactTestRenderer.act(() => auth().signOut());

  expect(seen).toEqual(['signed in']);
  expect(auth().user).toBeNull();
  remove();
});

test('slow before-sign-out work does not hold sign out for long', async () => {
  jest.useFakeTimers();
  try {
    getCurrentMember.mockResolvedValue(summary);
    const auth = await renderAuth();
    await ReactTestRenderer.act(() => auth().signIn('token', summary));
    auth().addBeforeSignOut(() => new Promise(() => {}));

    let done = false;
    ReactTestRenderer.act(() => {
      auth()
        .signOut()
        .then(() => {
          done = true;
        });
    });
    await ReactTestRenderer.act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(done).toBe(true);
    expect(auth().user).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});
