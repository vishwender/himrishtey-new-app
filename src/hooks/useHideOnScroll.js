import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

// How far (dp) a scroll goes one way before the heading hides or shows, so a
// small wobble of the finger does nothing.
export const TURN_DISTANCE = 16;
export const SLIDE_TIME = 260;

// A heading laid over the top of a list that slides up out of the way as the
// list scrolls down, and back as it scrolls up or reaches its top. Give the
// list `onScroll`, the heading `onLayout` and `translateY`, and call `reset`
// when the list starts again from its top.
//
// `progress` (0 shown, 1 hidden) moves everything else that makes room for
// the heading, in step with it. It runs on the native driver and hiding or
// showing sets no state: drawing the screen again, or laying its cards out
// again, in the middle of a scroll made it stutter. Moves at once with
// Remove animations on (`reduceMotion`).
//
// `hideForScroll()` is for a scroll the screen makes itself: it hides the
// heading at once if the list is already far enough down, as a short scroll
// would leave it covering what was scrolled to. `initialHeight` is used until
// the heading has been measured. While not `enabled` the heading stays (and
// comes back if it was hidden).
export default function useHideOnScroll(
  reduceMotion,
  { initialHeight = 0, enabled = true } = {},
) {
  const [height, setHeight] = useState(initialHeight);
  const progress = useRef(new Animated.Value(0)).current;
  const hidden = useRef(false);
  // Where the scroll last turned: its lowest offset while the heading shows,
  // its highest while hidden.
  const turn = useRef(0);
  const offset = useRef(0);

  const change = useCallback(
    (hide, animated) => {
      hidden.current = hide;
      progress.stopAnimation();
      if (!animated) {
        progress.setValue(hide ? 1 : 0);
        return;
      }
      Animated.timing(progress, {
        toValue: hide ? 1 : 0,
        duration: SLIDE_TIME,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    },
    [progress],
  );
  useEffect(() => () => progress.stopAnimation(), [progress]);

  useEffect(() => {
    if (!enabled && hidden.current) {
      turn.current = offset.current;
      change(false, !reduceMotion);
    }
  }, [change, enabled, reduceMotion]);

  const onScroll = useCallback(
    event => {
      const y = Math.max(0, event.nativeEvent.contentOffset.y);
      offset.current = y;
      if (!enabled) {
        turn.current = y;
        return;
      }
      const isHidden = hidden.current;
      turn.current = isHidden
        ? Math.max(turn.current, y)
        : Math.min(turn.current, y);
      const hide = isHidden
        ? y > 1 && turn.current - y < TURN_DISTANCE
        : y - turn.current > TURN_DISTANCE;
      if (hide !== isHidden) {
        turn.current = y;
        change(hide, !reduceMotion);
      }
    },
    [change, enabled, reduceMotion],
  );

  const reset = useCallback(() => {
    turn.current = 0;
    offset.current = 0;
    change(false, false);
  }, [change]);

  const hideForScroll = useCallback(() => {
    if (enabled && !hidden.current && offset.current > height) {
      turn.current = offset.current;
      change(true, !reduceMotion);
    }
  }, [change, enabled, height, reduceMotion]);

  const onLayout = useCallback(
    event => setHeight(event.nativeEvent.layout.height),
    [],
  );

  const translateY = useMemo(
    () =>
      progress.interpolate({ inputRange: [0, 1], outputRange: [0, -height] }),
    [progress, height],
  );
  return {
    height,
    progress,
    hideForScroll,
    onLayout,
    onScroll,
    reset,
    translateY,
  };
}
