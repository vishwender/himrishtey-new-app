import React from 'react';
import ReactTestRenderer from 'react-test-renderer';

import App from '../App';
import { getCurrentMember } from '../src/api/authApi';
import { queryClient } from '../src/query/queryClient';
import { clearSession, saveSession } from '../src/services/authStorage';

jest.mock('../src/api/authApi', () => ({
  login: jest.fn(),
  getCurrentMember: jest.fn(),
}));

let renderer;
afterEach(async () => {
  await ReactTestRenderer.act(async () => renderer?.unmount());
  renderer = null;
  // The app's own query client: clearing it stops its clean-up timers,
  // which would keep Jest from exiting.
  queryClient.clear();
  await clearSession();
});

async function renderApp() {
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });
  return renderer.root
    .findAll(node => node.type === 'Text')
    .map(node => node.props.children);
}

test('shows the welcome screen when there is no saved session', async () => {
  const texts = await renderApp();
  expect(texts).toContain('We Connect Hearts,\nNot Just Relationships');
  expect(texts).not.toContain('Welcome back'); // not the login form
});

test('a saved session goes straight to the tabs', async () => {
  await saveSession('saved-token', 7);
  getCurrentMember.mockResolvedValueOnce({ id: 7, full_name: 'Test Member' });
  const texts = await renderApp();
  expect(getCurrentMember).toHaveBeenCalled();
  expect(texts).toContain('Discover');
  expect(texts).not.toContain('We Connect Hearts,\nNot Just Relationships');
});
