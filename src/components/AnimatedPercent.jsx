import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';

// A whole percentage ("63%") that follows an Animated.Value (useCountUp's
// `progress`). It keeps the number in its own state, so each frame redraws
// only this text, not the screen around it. Hidden from screen readers,
// which read the final value from the CompletionBar beside it.
export default function AnimatedPercent({ progress, style }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!progress) {
      return undefined;
    }
    const id = progress.addListener(({ value }) => {
      const next = Math.round(value);
      setShown(current => (current === next ? current : next));
    });
    return () => progress.removeListener(id);
  }, [progress]);
  return (
    <Text style={style} importantForAccessibility="no-hide-descendants">
      {`${shown}%`}
    </Text>
  );
}
