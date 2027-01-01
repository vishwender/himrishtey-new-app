import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import useTapAnimation from './tapMotion';
import useReduceMotion from '../hooks/useReduceMotion';
import { ICON_STROKE, colors, radius, spacing, typography } from '../theme';

// variant: 'primary' (filled crimson), 'secondary' (crimson outline) or
// 'glass' (see-through white with a white outline, for use over photos).
// size: 'regular' (52 dp) or 'small' (44 dp, smaller text and icon).
// icon is an optional lucide icon component shown before the title;
// iconFilled draws it solid (for an on state, e.g. Shortlisted).
// iconAnimation (fly, pop, beat, ring, save, unlock or wiggle, see tapMotion) moves the
// icon on every tap; `loading`'s spinner waits for it to finish.
// iconAnimateOnMount (ms, or true for no delay) also plays it once that long
// after the button is first drawn, to draw the eye (Request a Callback).
// pressDelay (ms) runs onPress that long after the tap, so a screen it
// opens does not cover the icon's animation at once; taps meanwhile are
// ignored, and with Remove animations on it runs at once (My Profile's bar).
export default function AppButton({
  title,
  icon: Icon,
  iconFilled = false,
  iconAnimation,
  iconAnimateOnMount,
  pressDelay,
  onPress,
  variant = 'primary',
  size = 'regular',
  loading = false,
  disabled = false,
  style,
}) {
  const isPrimary = variant === 'primary';
  const isGlass = variant === 'glass';
  const small = size === 'small';
  // Text and icon colour.
  const tint = isPrimary || isGlass ? colors.onPrimary : colors.primary;
  const isDisabled = disabled || loading;
  const tap = useTapAnimation(Icon ? iconAnimation : undefined);
  const reduceMotion = useReduceMotion();
  const pressTimer = useRef(null);
  useEffect(() => () => clearTimeout(pressTimer.current), []);
  const handlePress = event => {
    tap.play();
    if (!pressDelay || reduceMotion) {
      onPress?.(event);
      return;
    }
    if (pressTimer.current) {
      return;
    }
    pressTimer.current = setTimeout(() => {
      pressTimer.current = null;
      onPress?.(event);
    }, pressDelay);
  };
  // The latest play(), for the one-off play on mount.
  const playRef = useRef(tap.play);
  playRef.current = tap.play;
  const mountDelay = iconAnimateOnMount === true ? 0 : iconAnimateOnMount;
  useEffect(() => {
    if (typeof mountDelay !== 'number') {
      return undefined;
    }
    const timer = setTimeout(() => playRef.current(), mountDelay);
    return () => clearTimeout(timer);
    // Once, on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Pressable
      accessibilityRole="button"
      // Keeps its name while `loading` shows only a spinner.
      accessibilityLabel={loading ? title : undefined}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={handlePress}
      style={({ pressed }) => [
        styles.base,
        small && styles.small,
        isPrimary ? styles.primary : isGlass ? styles.glass : styles.secondary,
        isPrimary && small && styles.primarySmall,
        pressed &&
          (isPrimary
            ? styles.primaryPressed
            : isGlass
            ? styles.glassPressed
            : styles.secondaryPressed),
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading && !tap.playing ? (
        <ActivityIndicator color={tint} />
      ) : (
        <View style={styles.content}>
          {Icon ? (
            <Animated.View style={tap.style}>
              <Icon
                size={small ? 16 : 18}
                strokeWidth={ICON_STROKE.small}
                color={tint}
                fill={iconFilled ? tint : 'none'}
              />
            </Animated.View>
          ) : null}
          <Text
            style={[styles.text, small && styles.textSmall, { color: tint }]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 3,
  },
  small: { minHeight: 44, paddingHorizontal: spacing.lg },
  // A small button's shadow stays close, without the regular glow.
  primarySmall: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 2,
  },
  primaryPressed: { backgroundColor: colors.primaryPressed },
  glass: {
    backgroundColor: colors.photoGlass,
    borderWidth: 1,
    borderColor: colors.photoGlassBorder,
  },
  glassPressed: { backgroundColor: colors.photoGlassPressed },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  secondaryPressed: { backgroundColor: colors.primarySoft },
  disabled: { opacity: 0.5 },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  text: typography.button,
  textSmall: { fontSize: 15, lineHeight: 20 },
});
