import React from 'react';
import { Animated } from 'react-native';
import { PlatformPressable } from '@react-navigation/elements';

import DuotoneIcon from '../DuotoneIcon';
import useReduceMotion from '../../hooks/useReduceMotion';
import { ICON_STROKE } from '../../theme';
import {
  PRESSED_ICON_SCALE,
  PRESS_SPRING,
  springTo,
  useIconPop,
} from '../tabMotion';

// The bottom tab bar's icons, moving like Discover's CategoryTabs: the
// selected tab's icon pops and a pressed tab's icon shrinks. Remove
// animations turns it off.

// A tab's icon, popping when focused; `press` (shared with its PressScaleTabButton) shrinks it
// while its tab is pressed.
export function AnimatedTabIcon({ Icon, focused, color, size, press }) {
  const reduceMotion = useReduceMotion();
  const transform = useIconPop(focused, press, reduceMotion);
  return (
    <Animated.View style={{ transform }}>
      {focused ? (
        <DuotoneIcon
          icon={Icon}
          color={color}
          size={size}
          strokeWidth={ICON_STROKE.selected}
        />
      ) : (
        <Icon color={color} size={size} />
      )}
    </Animated.View>
  );
}

// A tab button (React Navigation's own) that springs `press` down while held.
export function PressScaleTabButton({ press, onPressIn, onPressOut, ...rest }) {
  const reduceMotion = useReduceMotion();
  return (
    <PlatformPressable
      {...rest}
      onPressIn={event => {
        springTo(press, PRESSED_ICON_SCALE, PRESS_SPRING, reduceMotion);
        onPressIn?.(event);
      }}
      onPressOut={event => {
        springTo(press, 1, PRESS_SPRING, reduceMotion);
        onPressOut?.(event);
      }}
    />
  );
}

// The `tabBarIcon` and `tabBarButton` options for one tab, sharing its press
// value. Make once per tab (not per render), e.g. at module level.
export function animatedTabOptions(Icon) {
  const press = new Animated.Value(1);
  return {
    tabBarIcon: ({ focused, color, size }) => (
      <AnimatedTabIcon
        Icon={Icon}
        focused={focused}
        color={color}
        size={size}
        press={press}
      />
    ),
    tabBarButton: buttonProps => (
      <PressScaleTabButton {...buttonProps} press={press} />
    ),
  };
}
