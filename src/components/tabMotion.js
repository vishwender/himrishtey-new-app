import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

// Motion for tab rows: Discover's CategoryTabs (icons and sliding underline)
// and the bottom tab bar's icons, so both feel the same. All on the native
// driver.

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
// The sliding line: quick, with a slight overshoot at the new tab.
export const SLIDE_SPRING = { friction: 8, tension: 120, useNativeDriver: true };
// The sliding line's width as a share of a tab's width, and its thickness.
export const LINE_SHARE = 0.8;
export const LINE_HEIGHT = 3;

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

// The sliding line's place: an Animated.Value following `index`, which jumps
// on its first placement (once `ready`) and with Remove animations on.
export function useSlidingIndex(index, ready, reduceMotion) {
  const position = useRef(new Animated.Value(Math.max(index, 0))).current;
  const placed = useRef(false);
  useEffect(() => {
    if (index < 0 || !ready) {
      return undefined;
    }
    const jump = reduceMotion || !placed.current;
    placed.current = true;
    const animation = springTo(position, index, SLIDE_SPRING, jump);
    return () => animation?.stop();
  }, [index, ready, reduceMotion, position]);
  return position;
}

// The line's width and translateX for `count` equal tabs across `width`
// (less `inset` on each side).
export function slidingLine(position, width, count, inset = 0) {
  const tabWidth = count ? (width - inset * 2) / count : 0;
  const lineWidth = tabWidth * LINE_SHARE;
  const start = inset + (tabWidth - lineWidth) / 2;
  return {
    width: lineWidth,
    translateX: position.interpolate({
      inputRange: [0, 1],
      outputRange: [start, start + tabWidth],
      extrapolate: 'extend',
    }),
  };
}
