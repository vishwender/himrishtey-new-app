import React, { useId, useMemo, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors, radius } from '../theme';

// Profile completion bar: a white track (it sits on primarySoft cards) and
// the completed part as a crimson-to-indigo gradient (as on the website),
// spread across the filled part. `value` is a whole percentage, 0–100.
// The gradient is drawn at its measured size, as in PhotoShade.
// With `progress` (an Animated.Value 0–100, from useCountUp) the filled part
// follows it: drawn once at its final width, it slides in from the left
// (translateX, clipped by the track), so it runs on the native driver and is
// neither laid out nor redrawn on every frame.
export default function CompletionBar({ value, progress, style }) {
  const percent = Math.max(0, Math.min(100, Number(value) || 0));
  const [size, setSize] = useState(null);
  const [trackWidth, setTrackWidth] = useState(null);
  const id = `completion${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const a11y = {
    accessible: true,
    accessibilityRole: 'progressbar',
    accessibilityLabel: 'Profile completion',
    accessibilityValue: { min: 0, max: 100, now: percent },
  };

  const fillWidth = trackWidth ? Math.ceil((trackWidth * percent) / 100) : 0;
  // The fill's right edge sits at `progress`% of the track.
  const translateX = useMemo(
    () =>
      progress && trackWidth
        ? progress.interpolate({
            inputRange: [0, 100],
            outputRange: [-fillWidth, trackWidth - fillWidth],
            extrapolate: 'clamp',
          })
        : null,
    [progress, trackWidth, fillWidth],
  );

  if (progress) {
    return (
      <View
        style={[styles.track, style]}
        {...a11y}
        onLayout={event => setTrackWidth(event.nativeEvent.layout.width)}
      >
        {translateX && fillWidth > 0 ? (
          <Animated.View
            style={[
              styles.fill,
              { width: fillWidth, transform: [{ translateX }] },
            ]}
          >
            <Gradient id={id} width={fillWidth} height={styles.track.height} />
          </Animated.View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={[styles.track, style]} {...a11y}>
      <View
        style={[styles.fill, { width: `${percent}%` }]}
        onLayout={event => {
          const { width, height } = event.nativeEvent.layout;
          setSize(width > 0 ? { width: Math.ceil(width), height } : null);
        }}
      >
        {size ? (
          <Gradient id={id} width={size.width} height={size.height} />
        ) : null}
      </View>
    </View>
  );
}

function Gradient({ id, width, height }) {
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={colors.primary} />
          <Stop offset="1" stopColor={colors.secondary} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
    </Svg>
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
