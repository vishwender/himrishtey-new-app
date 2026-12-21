import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

// Motion for tab rows: the icons of Search's modes and the bottom tab bar, so
// they feel the same (Discover's CategoryTabs has its own, stronger motion).
// All on the native driver.

// The selected icon grows to this size and lifts by ICON_LIFT dp.
export const ACTIVE_ICON_SCALE = 1.18;
export const ICON_LIFT = -3;
// A pressed tab's icon shrinks to this size until it is released.
export const PRESSED_ICON_SCALE = 0.86;
// A lively spring with a small overshoot, so the icon "pops".
export const SELECT_SPRING = {
  friction: 3.5,
  tension: 170,
  useNativeDriver: true,
};
export const PRESS_SPRING = { friction: 6, tension: 300, useNativeDriver: true };

// Springs `value` to `toValue`, or sets it at once when `reduceMotion`.
export function springTo(value, toValue, spring, reduceMotion) {
  if (reduceMotion) {
    value.setValue(toValue);
    return null;
  }
  const animation = Animated.spring(value, { toValue, ...spring });
  animation.start();
  return animation;
}

// The icon's transform: pops when `active` (0 → 1 spring), multiplied by
// `press` (an Animated.Value at 1, or PRESSED_ICON_SCALE while pressed).
export function useIconPop(active, press, reduceMotion) {
  const selection = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => {
    const animation = springTo(
      selection,
      active ? 1 : 0,
      SELECT_SPRING,
      reduceMotion,
    );
    return () => animation?.stop();
  }, [active, reduceMotion, selection]);

  const grow = selection.interpolate({
    inputRange: [0, 1],
    outputRange: [1, ACTIVE_ICON_SCALE],
  });
  const lift = selection.interpolate({
    inputRange: [0, 1],
    outputRange: [0, ICON_LIFT],
  });
  return [
    { translateY: lift },
    { scale: press ? Animated.multiply(grow, press) : grow },
  ];
}
