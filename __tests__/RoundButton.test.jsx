import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  StyleSheet,
} from 'react-native';
import { Heart } from 'lucide-react-native';

import RoundButton from '../src/components/profile/RoundButton';
import { colors } from '../src/theme';

const { act } = ReactTestRenderer;

let r;
let finish;
beforeEach(() => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(false);
  // Holds the tap animation until the test finishes it.
  finish = null;
  jest.spyOn(Animated, 'timing').mockImplementation(() => ({
    start: done => (finish = () => done?.({ finished: true })),
    stop: jest.fn(),
  }));
});
afterEach(() => {
  act(() => r?.unmount());
  r = null;
  jest.restoreAllMocks();
});

async function render(props) {
  await act(async () => {
    const element = (
      <RoundButton label="Like profile" icon={Heart} {...props} />
    );
    if (r) {
      r.update(element);
    } else {
      r = ReactTestRenderer.create(element);
    }
  });
}
const button = () =>
  r.root.find(
    n => n.props.accessibilityLabel === 'Like profile' && n.props.onPress,
  );
const spinners = () => r.root.findAllByType(ActivityIndicator);

test('plays its animation on tap and shows the spinner only after it', async () => {
  const onPress = jest.fn();
  await render({ animation: 'beat', onPress });
  await act(async () => button().props.onPress());
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(Animated.timing).toHaveBeenCalledTimes(1);

  await render({ animation: 'beat', onPress, busy: true });
  expect(spinners()).toHaveLength(0);
  await act(async () => finish());
  expect(spinners()).toHaveLength(1);
});

test('glass: see-through, and dims only its icon when disabled', async () => {
  await render({ glass: true, disabled: true });
  const style = StyleSheet.flatten(button().props.style({ pressed: false }));
  expect(style.backgroundColor).toBe(colors.darkGlass);
  expect(style.opacity).toBeUndefined();
  expect(button().props.accessibilityState.disabled).toBe(true);
});

test('does not animate without an animation or with Remove animations on', async () => {
  const onPress = jest.fn();
  await render({ onPress, busy: false });
  await act(async () => button().props.onPress());
  expect(Animated.timing).not.toHaveBeenCalled();

  act(() => r.unmount());
  r = null;
  AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(true);
  await render({ animation: 'beat', onPress });
  await act(async () => button().props.onPress());
  expect(Animated.timing).not.toHaveBeenCalled();
  expect(onPress).toHaveBeenCalledTimes(2);

  await render({ animation: 'beat', onPress, busy: true });
  expect(spinners()).toHaveLength(1);
});
