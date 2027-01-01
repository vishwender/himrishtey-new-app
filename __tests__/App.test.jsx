import React from 'react';
import { StyleSheet } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';

import App from '../App';
import { getAppVersion } from '../src/api/appApi';
import { getCurrentMember } from '../src/api/authApi';
import { navigationRef } from '../src/navigation/navigationRef';
import { MESSAGE_ROUTES } from '../src/services/seenAppMessages';
import pageTitle from '../src/navigation/pageTitles';
import { queryClient } from '../src/query/queryClient';
import { clearSession, saveSession } from '../src/services/authStorage';

jest.mock('../src/api/authApi', () => ({
  login: jest.fn(),
  getCurrentMember: jest.fn(),
}));

jest.mock('../src/api/appApi', () => ({
  getAppMessages: jest.fn(async () => []),
  getAppVersion: jest.fn(async () => null),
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

test('a version too old to use shows only the update screen', async () => {
  await saveSession('saved-token', 7);
  getCurrentMember.mockResolvedValueOnce({ id: 7, full_name: 'Test Member' });
  // The mocked app is build 1.
  getAppVersion.mockResolvedValueOnce({ latest_build: 3, minimum_build: 2 });
  const texts = await renderApp();
  expect(texts).toContain('Update required');
  expect(texts).not.toContain('Discover');
  expect(texts).not.toContain('Later');
});

test('a newer version is offered over the app, signed out too', async () => {
  getAppVersion.mockResolvedValueOnce({ latest_build: 3, minimum_build: 1 });
  const texts = await renderApp();
  expect(texts).toContain('Update available');
  expect(texts).toContain('We Connect Hearts,\nNot Just Relationships');
});

test('the tab bar lies over Discover, and the other tabs end above it', async () => {
  await saveSession('saved-token', 7);
  getCurrentMember.mockResolvedValue({ id: 7, full_name: 'Test Member' });
  await renderApp();
  const { root } = renderer;
  const styles = () =>
    root
      .findAll(node => typeof node.type === 'string')
      .map(node => StyleSheet.flatten(node.props.style) || {});
  const bars = () =>
    styles().filter(
      style => style.position === 'absolute' && style.height === 57,
    );
  const paddedScenes = () =>
    styles().filter(style => style.flex === 1 && style.paddingBottom === 57);
  // Discover's bar can slide; its screen runs behind it.
  expect(bars()).toHaveLength(1);
  expect(bars()[0].transform).toEqual([{ translateY: 0 }]);
  expect(paddedScenes()).toHaveLength(0);

  await ReactTestRenderer.act(async () =>
    navigationRef.navigate('Main', { screen: 'Account' }),
  );
  expect(bars()).toHaveLength(1);
  expect(paddedScenes()).toHaveLength(1);
});

test('every detail screen has its title in the top bar', async () => {
  await saveSession('saved-token', 7);
  getCurrentMember.mockResolvedValue({ id: 7, full_name: 'Test Member' });
  await renderApp();
  await ReactTestRenderer.act(async () => navigationRef.navigate('Settings'));
  const { routeNames } = navigationRef.getRootState();
  // A staff message's button opens one of them.
  expect(routeNames).toEqual(
    expect.arrayContaining(Object.values(MESSAGE_ROUTES)),
  );
  // No bar: the tabs have their own header, the profiles a full photo.
  const without = ['Main', 'MemberProfile', 'MyProfile'];
  expect(routeNames.filter(name => !pageTitle({ name }))).toEqual(without);
  expect(navigationRef.getCurrentOptions().title).toBe('Settings');
});
