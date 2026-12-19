import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';

export const COUNT_UP_DURATION = 1000;
// A soft ease-out: quick at first, settling in gently at the end.
const COUNT_UP_EASING = Easing.bezier(0.22, 1, 0.36, 1);

// Counts a number up from 0 to `target` (e.g. the Account tab's profile
// completion): returns `progress`, an Animated.Value that drives both the
// bar (CompletionBar's `progress`) and the number shown with it
// (AnimatedPercent), so they stay in step. A new `replayKey` (e.g. bumped on
// every focus) starts again from 0; a new `target` glides on from where it
// is. Skipped, showing the target at once, when the phone's "Remove
// animations" setting is on. It runs on the native driver, so the bar moves
// on Android's animation thread even while JS is busy; the number follows
// through a listener, which redraws only AnimatedPercent. `duration` (ms)
// defaults to COUNT_UP_DURATION.
export default function useCountUp(
  target,
  replayKey,
  duration = COUNT_UP_DURATION,
) {
  const goal = Math.max(0, Number(target) || 0);
  const progress = useRef(new Animated.Value(0)).current;
  const lastReplay = useRef(replayKey);

  useEffect(() => {
    let cancelled = false;
    let animation = null;
    if (lastReplay.current !== replayKey) {
      lastReplay.current = replayKey;
      progress.stopAnimation();
      progress.setValue(0);
    }
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then(reduceMotion => {
        if (cancelled) {
          return;
        }
        if (reduceMotion) {
          progress.setValue(goal);
          return;
        }
        animation = Animated.timing(progress, {
          toValue: goal,
          duration,
          easing: COUNT_UP_EASING,
          useNativeDriver: true,
        });
        animation.start();
      });
    return () => {
      cancelled = true;
      animation?.stop();
    };
  }, [goal, replayKey, duration, progress]);

  return { progress };
}
