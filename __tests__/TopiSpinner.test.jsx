import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AccessibilityInfo, Animated } from 'react-native';

import TopiSpinner from '../src/components/TopiSpinner';

const { act } = ReactTestRenderer;

let r;
let loop;
beforeEach(() => {
  loop = { start: jest.fn(), stop: jest.fn() };
  jest.spyOn(Animated, 'loop').mockReturnValue(loop);
});
afterEach(() => {
  act(() => r?.unmount());
  r = null;
  jest.restoreAllMocks();
});

async function render(reduceMotion) {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(reduceMotion);
  await act(async () => {
    r = ReactTestRenderer.create(<TopiSpinner />);
  });
}

test('turns until it is removed, and is read as loading', async () => {
  await render(false);
  expect(loop.start).toHaveBeenCalledTimes(1);
  expect(loop.stop).not.toHaveBeenCalled();
  expect(r.toJSON().props).toMatchObject({
    accessibilityRole: 'progressbar',
    accessibilityLabel: 'Loading',
  });

  act(() => r.unmount());
  r = null;
  expect(loop.stop).toHaveBeenCalledTimes(1);
});

test('stands still with Remove animations on', async () => {
  await render(true);
  expect(loop.stop).toHaveBeenCalledTimes(loop.start.mock.calls.length);
});
