import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { AccessibilityInfo, Animated } from 'react-native';

import useBellShake, { resetBellShake } from '../src/hooks/useBellShake';

const { act } = ReactTestRenderer;

let r;
let sequence;
beforeEach(() => {
  resetBellShake();
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(false);
  sequence = jest
    .spyOn(Animated, 'sequence')
    .mockReturnValue({ start: jest.fn(), stop: jest.fn() });
});
afterEach(() => {
  act(() => r?.unmount());
  r = null;
  jest.restoreAllMocks();
});

function Bell({ memberId, ready, unread }) {
  useBellShake(memberId, ready, unread);
  return null;
}

async function show(props) {
  await act(async () => {
    if (r) {
      r.update(<Bell {...props} />);
    } else {
      r = ReactTestRenderer.create(<Bell {...props} />);
    }
  });
}

test('rings once when ready and something is unread', async () => {
  await show({ memberId: 1, ready: false, unread: 2 });
  expect(sequence).not.toHaveBeenCalled();

  await show({ memberId: 1, ready: true, unread: 2 });
  expect(sequence).toHaveBeenCalledTimes(1);

  await show({ memberId: 1, ready: true, unread: 3 });
  act(() => r.unmount());
  r = null;
  await show({ memberId: 1, ready: true, unread: 3 });
  expect(sequence).toHaveBeenCalledTimes(1);
});

test('does not ring when nothing is unread, nor later this launch', async () => {
  await show({ memberId: 1, ready: true, unread: 0 });
  await show({ memberId: 1, ready: true, unread: 1 });
  expect(sequence).not.toHaveBeenCalled();
});

test('rings again for another account', async () => {
  await show({ memberId: 1, ready: true, unread: 1 });
  await show({ memberId: 2, ready: true, unread: 1 });
  expect(sequence).toHaveBeenCalledTimes(2);
});

test('does not ring with Remove animations on', async () => {
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(true);
  await show({ memberId: 1, ready: false, unread: 1 });
  await show({ memberId: 1, ready: true, unread: 1 });
  expect(sequence).not.toHaveBeenCalled();
});
