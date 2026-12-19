import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { QueryClientProvider } from '@tanstack/react-query';

import { isMemberKey, queryKeys } from '../src/query/keys';
import MemberCacheReset from '../src/query/MemberCacheReset';
import useCurrentMember from '../src/query/useCurrentMember';
import { getCurrentMember } from '../src/api/authApi';
import { createQueryClient, shouldRetry } from '../src/query/queryClient';
import createTestQueryClient from '../jest/queryClient';

const mockAuth = { user: { id: 1 } };
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => mockAuth,
}));

jest.mock('../src/api/authApi', () => ({ getCurrentMember: jest.fn() }));

const { act } = ReactTestRenderer;

// Shows what useCurrentMember gives: the name, or the error.
function CurrentMember() {
  const query = useCurrentMember();
  return query.isError ? `error:${query.error.message}` : query.data?.full_name;
}

async function renderShared(client, count) {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        {Array.from({ length: count }, (_, i) => (
          <CurrentMember key={i} />
        ))}
      </QueryClientProvider>,
    );
  });
  return renderer;
}

test("screens showing the member's own profile share one read", async () => {
  getCurrentMember.mockResolvedValue({ id: 1, full_name: 'Me' });
  const client = createQueryClient({ queries: { gcTime: Infinity } });
  const renderer = await renderShared(client, 2);
  expect(renderer.toJSON()).toEqual(['Me', 'Me']);
  expect(getCurrentMember).toHaveBeenCalledTimes(1);
  act(() => renderer.unmount());
});

test("another member's profile counts as failed, with no message", async () => {
  getCurrentMember.mockResolvedValue({ id: 2, full_name: 'Someone' });
  const client = createTestQueryClient();
  const renderer = await renderShared(client, 1);
  expect(renderer.toJSON()).toBe('error:');
  act(() => renderer.unmount());
});

test('keys start with the member, as text', () => {
  expect(queryKeys.interests(5, 'sent')).toEqual([
    'member',
    '5',
    'interests',
    'sent',
  ]);
  expect(isMemberKey(queryKeys.activityStats(5), '5')).toBe(true);
  expect(isMemberKey(queryKeys.activityStats(5), 6)).toBe(false);
  expect(isMemberKey(['other'], 5)).toBe(false);
});

test('retries once after a network or server error, never after a 4xx', () => {
  expect(shouldRetry(0, { status: null })).toBe(true);
  expect(shouldRetry(0, { status: 503 })).toBe(true);
  expect(shouldRetry(1, { status: 503 })).toBe(false);
  expect(shouldRetry(0, { status: 422 })).toBe(false);
  expect(shouldRetry(0, { status: 401 })).toBe(false);
});

test("drops other accounts' data when the account changes, and all on sign out", async () => {
  const client = createQueryClient({ queries: { gcTime: Infinity } });
  client.setQueryData(queryKeys.activityStats(1), { profile_views: 1 });
  client.setQueryData(queryKeys.activityStats(2), { profile_views: 2 });

  let renderer;
  const tree = () => (
    <QueryClientProvider client={client}>
      <MemberCacheReset />
    </QueryClientProvider>
  );
  await act(async () => {
    renderer = ReactTestRenderer.create(tree());
  });
  expect(client.getQueryData(queryKeys.activityStats(1))).toBeDefined();
  expect(client.getQueryData(queryKeys.activityStats(2))).toBeUndefined();

  mockAuth.user = null;
  await act(async () => renderer.update(tree()));
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  act(() => renderer.unmount());
});
