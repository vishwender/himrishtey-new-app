import React from 'react';

import AnimatedCount from './AnimatedCount';

// A whole percentage ("63%") that follows an Animated.Value (useCountUp's
// `progress`); see AnimatedCount. Screen readers read the final value from
// the CompletionBar beside it.
export default function AnimatedPercent({ progress, style }) {
  return <AnimatedCount progress={progress} suffix="%" style={style} />;
}
