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

// How much of a page's slide it takes the heading to go (useFollowScroll). Not
// all of it, as the space kept for the heading shows between two pages.
export const FOLLOW_SHARE = 0.5;

// The same for a list that pages (`step` dp a page, 0 until it is known), but
// following the finger: as one page slides away the heading slides out with
// it, gone by halfway, and swiping back brings it in the same way. A drag
// that springs back leaves it as it was. `progress` is worked out from the
// list's own offset on the native driver, so it moves in the very frame the
// list does; give the `onScroll` returned here to an Animated list. While not
// `enabled` it stays 0.
export function useFollowScroll({ step, enabled = true }) {
  const [height, setHeight] = useState(0);
  const scrollY = useRef(new Animated.Value(0)).current;
  // The offset where hiding starts: `progress` goes from 0 there to 1 half
  // a page further down. It moves on only once the list is past that by a whole page,
  // when progress is 0 or 1 whichever of the two pages it is measured from.
  const start = useRef(new Animated.Value(0)).current;
  const gate = useRef(new Animated.Value(enabled ? 1 : 0)).current;
  const now = useRef({ start: 0, offset: 0, step }).current;
  now.step = step;

  const moveStart = useCallback(
    to => {
      if (to !== now.start) {
        now.start = to;
        start.setValue(to);
      }
    },
    [now, start],
  );

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        useNativeDriver: true,
        listener: event => {
          const y = Math.max(0, event.nativeEvent.contentOffset.y);
          now.offset = y;
          if (!now.step) {
            return;
          }
          // Offsets are whole pixels, so a page may end a little short.
          const pages = (y - now.start) / now.step;
          if (pages > 1.99) {
            moveStart((Math.floor(y / now.step + 0.01) - 1) * now.step);
          } else if (pages < -0.99) {
            moveStart(Math.ceil(y / now.step - 0.01) * now.step);
          }
        },
      }),
    [moveStart, now, scrollY],
  );

  // Shown where the list is now.
  useEffect(() => {
    moveStart(step ? Math.ceil(now.offset / step - 0.01) * step : 0);
    gate.setValue(enabled ? 1 : 0);
  }, [enabled, gate, moveStart, now, step]);

  const reset = useCallback(() => {
    now.offset = 0;
    scrollY.setValue(0);
    moveStart(0);
  }, [moveStart, now, scrollY]);

  const onLayout = useCallback(
    event => setHeight(event.nativeEvent.layout.height),
    [],
  );

  const progress = useMemo(
    () =>
      Animated.multiply(
        Animated.subtract(scrollY, start).interpolate({
          inputRange: [0, (step || 1) * FOLLOW_SHARE],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
        gate,
      ),
    [gate, scrollY, start, step],
  );
  const translateY = useMemo(
    () =>
      progress.interpolate({ inputRange: [0, 1], outputRange: [0, -height] }),
    [progress, height],
  );
  return { height, progress, onLayout, onScroll, reset, translateY };
}
