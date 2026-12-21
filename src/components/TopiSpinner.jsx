import React, { useEffect, useRef } from 'react';
import { Animated, Easing, PixelRatio, StyleSheet, View } from 'react-native';

import useReduceMotion from '../hooks/useReduceMotion';
import { brand } from '../theme';

// brand.topiSpinner: frames of 216x168, one below another, showing a quarter
// turn. The band's pattern repeats 4 times around the cap, so the last frame
// leads back to the first (scripts/make-topi-spinner.py).
const FRAMES = 24;
const FRAME_RATIO = 168 / 216;
const QUARTER_TURN = 1500;

// Shows frame 0, 1, 2 … in turn as `progress` goes from 0 to 1: each frame
// holds still, then jumps to the next.
function frameOffset(progress, height) {
  const inputRange = [];
  const outputRange = [];
  for (let i = 0; i < FRAMES; i += 1) {
    inputRange.push(i / FRAMES, (i + 0.999) / FRAMES);
    outputRange.push(-i * height, -i * height);
  }
  return progress.interpolate({
    inputRange,
    outputRange,
    extrapolate: 'clamp',
  });
}

// A Himachali topi with the app's border band, turning in place: the
// spinner of the splash screen and of whole screens still loading (see
// TopiLoader). It stands still with Remove animations on.
export default function TopiSpinner({ width = 64, style }) {
  const reduceMotion = useReduceMotion();
  const progress = useRef(new Animated.Value(0)).current;
  // Whole pixels, so no sliver of the next frame shows.
  const height = PixelRatio.roundToNearestPixel(width * FRAME_RATIO);

  useEffect(() => {
    progress.setValue(0);
    if (reduceMotion) {
      return undefined;
    }
    const animation = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: QUARTER_TURN,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [progress, reduceMotion]);

  return (
    <View
      style={[styles.window, { width, height }, style]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
    >
      <Animated.Image
        source={brand.topiSpinner}
        style={{
          width,
          height: height * FRAMES,
          transform: [{ translateY: frameOffset(progress, height) }],
        }}
        resizeMode="stretch"
        fadeDuration={0}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden' },
});
