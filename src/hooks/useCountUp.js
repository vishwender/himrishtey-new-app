import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';

export const COUNT_UP_DURATION = 1000;
// A soft ease-out: quick at first, settling in gently at the end.
const COUNT_UP_EASING = Easing.bezier(0.22, 1, 0.36, 1);

// Counts a number up from 0 to `target` (e.g. the Account tab's profile
// completion). Returns two Animated.Values that move together, with the same
// duration and easing:
// - `progress`, on the native driver, for views (CompletionBar's
//   `progress`): it moves on Android's animation thread even while JS is
//   busy;
// - `count`, driven in JS, for the number shown (AnimatedCount,
//   AnimatedPercent), which follows it through a listener. A native-driven
//   value does not send its frames back to JS listeners in this app (React
//   Native 0.87, new architecture), so a number following `progress` stayed
//   at 0 on the phone (Jest runs everything in JS, so tests did not show it).
// A new `replayKey` (e.g. bumped on every focus) starts again from 0; a new
// `target` glides on from where it is. Skipped, showing the target at once,
// when the phone's "Remove animations" setting is on. `duration` (ms)
// defaults to COUNT_UP_DURATION.
export default function useCountUp(
  target,
  replayKey,
  duration = COUNT_UP_DURATION,
) {
  const goal = Math.max(0, Number(target) || 0);
  const progress = useRef(new Animated.Value(0)).current;
  const count = useRef(new Animated.Value(0)).current;
  const lastReplay = useRef(replayKey);

  useEffect(() => {
    let cancelled = false;
    let animations = [];
    const values = [progress, count];
    if (lastReplay.current !== replayKey) {
      lastReplay.current = replayKey;
      values.forEach(value => {
        value.stopAnimation();
        value.setValue(0);
      });
    }
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then(reduceMotion => {
        if (cancelled) {
          return;
        }
        if (reduceMotion) {
          values.forEach(value => value.setValue(goal));
          return;
        }
        animations = values.map(value =>
          Animated.timing(value, {
            toValue: goal,
            duration,
            easing: COUNT_UP_EASING,
            useNativeDriver: value === progress,
          }),
        );
        animations.forEach(animation => animation.start());
      });
    return () => {
      cancelled = true;
      animations.forEach(animation => animation.stop());
    };
  }, [goal, replayKey, duration, progress, count]);

  return { progress, count };
}
