import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';

import useReduceMotion from './useReduceMotion';

// Waits for the loading screen to fade before ringing, so it is seen.
export const BELL_SHAKE_DELAY = 700;
// Degrees of each swing, dying away like a ringing bell.
const SWINGS = [24, -22, 18, -14, 10, -6, 3, 0];
const SWING_DURATION = 85;

// Accounts whose bell has rung since the app started: it rings once per
// launch (and per account, if another signs in), whichever header shows it.
const rung = new Set();

// For tests: forget which bells have rung.
export function resetBellShake() {
  rung.clear();
}

// Rings the bell once, when the notifications are first `ready` after launch
// (useNotifications: the first check, saved pushes and reminder choices all
// loaded) and there is something unread. Returns the bell's transform
// (rotation about its top; give the view `transformOrigin: 'top'`).
// Skipped when the phone's "Remove animations" setting is on.
export default function useBellShake(memberId, ready, unreadCount) {
  const reduceMotion = useReduceMotion();
  const angle = useRef(new Animated.Value(0)).current;
  const animation = useRef(null);

  useEffect(() => {
    if (memberId == null || !ready || rung.has(memberId)) {
      return;
    }
    // Loaded: ring now if anything is unread, and never again this launch.
    rung.add(memberId);
    if (!(unreadCount > 0) || reduceMotion) {
      return;
    }
    animation.current = Animated.sequence([
      Animated.delay(BELL_SHAKE_DELAY),
      ...SWINGS.map(toValue =>
        Animated.timing(angle, {
          toValue,
          duration: SWING_DURATION,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ),
    ]);
    animation.current.start();
  }, [memberId, ready, unreadCount, reduceMotion, angle]);

  // Stops when Remove animations turns out to be on (it is read after the
  // first render) and when the header goes away.
  useEffect(() => {
    if (reduceMotion && animation.current) {
      animation.current.stop();
      angle.setValue(0);
    }
  }, [reduceMotion, angle]);
  useEffect(() => () => animation.current?.stop(), []);

  const rotate = angle.interpolate({
    inputRange: [-180, 180],
    outputRange: ['-180deg', '180deg'],
  });
  return [{ rotate }];
}
