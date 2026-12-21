import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AccessibilityInfo, Animated, Image } from 'react-native';

import LoadingOverlay from '../src/components/LoadingOverlay';
import { notifyIntroLogoShown } from '../src/hooks/useIntroAnimation';
import { brand } from '../src/theme';

const { act } = ReactTestRenderer;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

let r;
beforeEach(() => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(false);
  // Jest has no native animation driver: run the same animation in JS.
  const timing = Animated.timing;
  jest
    .spyOn(Animated, 'timing')
    .mockImplementation((value, config) =>
      timing(value, { ...config, useNativeDriver: false }),
    );
});
afterEach(() => {
  act(() => r?.unmount());
  r = null;
  jest.restoreAllMocks();
});

const hasImage = source =>
  r.root.findAllByType(Image).some(image => image.props.source === source);
const hasLogo = () => hasImage(brand.logo);
const isGone = () => r.toJSON() === null;

function render(props) {
  act(() => {
    r = ReactTestRenderer.create(<LoadingOverlay {...props} />);
  });
}
async function update(props) {
  await act(async () => r.update(<LoadingOverlay {...props} />));
}

test('shows the logo while loading', () => {
  render({ loading: true, toWelcome: true });
  expect(hasLogo()).toBe(true);
  expect(isGone()).toBe(false);
});

test('to the tabs: the whole loading screen fades out, then goes', async () => {
  render({ loading: true, toWelcome: false });
  await update({ loading: false, toWelcome: false });
  expect(hasLogo()).toBe(true); // fading, logo included
  await act(async () => wait(400));
  expect(isGone()).toBe(true);
});

test('to Welcome: drops its logo once Welcome shows its own', async () => {
  render({ loading: true, toWelcome: true });
  await update({ loading: false, toWelcome: true });
  expect(hasLogo()).toBe(true); // waiting for Welcome's logo

  await act(async () => notifyIntroLogoShown());
  expect(hasLogo()).toBe(false); // only the map and spinner fade
  expect(hasImage(brand.splashMap)).toBe(true);
  expect(isGone()).toBe(false);

  await act(async () => wait(400));
  expect(isGone()).toBe(true);
});

test('to Welcome: does not wait forever for the logo', async () => {
  render({ loading: true, toWelcome: true });
  await update({ loading: false, toWelcome: true });
  await act(async () => wait(1000)); // 600 ms wait + 250 ms fade
  expect(isGone()).toBe(true);
});

test('with Remove animations on, it goes at once', async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(true);
  render({ loading: true, toWelcome: false });
  await update({ loading: false, toWelcome: false });
  expect(isGone()).toBe(true);
});
