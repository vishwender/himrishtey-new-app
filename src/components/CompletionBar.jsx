import React, { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors, radius } from '../theme';

// Profile completion bar: a white track (it sits on primarySoft cards) and
// the completed part as a crimson-to-indigo gradient (as on the website),
// spread across the filled part. `value` is a whole percentage, 0–100.
// The gradient is drawn at its measured size, as in PhotoShade.
export default function CompletionBar({ value, style }) {
  const percent = Math.max(0, Math.min(100, Number(value) || 0));
  const [size, setSize] = useState(null);
  const id = `completion${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View
      style={[styles.track, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Profile completion"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
    >
      <View
        style={[styles.fill, { width: `${percent}%` }]}
        onLayout={event => {
          const { width, height } = event.nativeEvent.layout;
          setSize(width > 0 ? { width: Math.ceil(width), height } : null);
        }}
      >
        {size ? (
          <Svg width={size.width} height={size.height}>
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={colors.primary} />
                <Stop offset="1" stopColor={colors.secondary} />
              </LinearGradient>
            </Defs>
            <Rect
              width={size.width}
              height={size.height}
              fill={`url(#${id})`}
            />
          </Svg>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 8,
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  fill: {
    height: '100%',
    overflow: 'hidden',
    borderRadius: radius.pill,
    // Shown until the gradient is measured and drawn.
    backgroundColor: colors.primary,
  },
});
