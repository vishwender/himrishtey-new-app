import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';

// A whole number that follows an Animated.Value (useCountUp's `progress`),
// with an optional `suffix` (AnimatedPercent's "%"). It keeps the number in
// its own state, so each frame redraws only this text, not the screen around
// it. Hidden from screen readers, which read the final value from beside it
// (a bar, or the tile's label).
export default function AnimatedCount({ progress, suffix = '', style }) {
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
      {`${shown}${suffix}`}
    </Text>
  );
}
