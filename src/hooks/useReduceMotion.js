import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// Whether the phone's "Remove animations" setting is on (then nothing should
// move). Follows the setting while mounted.
export default function useReduceMotion() {
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(value => mounted && setReduceMotion(Boolean(value)))
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener?.(
      'reduceMotionChanged',
      value => setReduceMotion(Boolean(value)),
    );
    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);
  return reduceMotion;
}
