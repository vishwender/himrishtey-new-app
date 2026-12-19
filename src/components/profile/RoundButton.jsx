import React from 'react';
import { ActivityIndicator, Animated, Pressable, StyleSheet } from 'react-native';

import useTapAnimation from '../tapMotion';
import { colors, iconColor, radius } from '../../theme';

// A round icon button over a profile photo (ProfileHero). `primary`:
// crimson with a white icon (Send Interest); otherwise white with the icon
// in its own colour (or `color`, for a role colour such as the back arrow's),
// `filled` for an on state (Shortlisted, Liked). `animation` (fly, pop, beat
// or wiggle, see tapMotion's TAP_ANIMATIONS) plays on every tap, and `busy`'s spinner waits
// for it to finish; none with Remove animations on. The label is read by
// screen readers.
export default function RoundButton({
  label,
  icon: Icon,
  color: iconTint,
  primary = false,
  filled = false,
  selected,
  busy = false,
  disabled = false,
  animation,
  onPress,
}) {
  // `playing`: the icon is not yet replaced by busy's spinner.
  const tap = useTapAnimation(animation);
  const handlePress = event => {
    tap.play();
    onPress?.(event);
  };

  const color = primary ? colors.onPrimary : iconTint || iconColor(Icon);
  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.roundButton,
        primary && styles.roundPrimary,
        pressed && (primary ? styles.roundPrimaryPressed : styles.roundPressed),
        disabled && styles.roundDisabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy, selected }}
    >
      {busy && !tap.playing ? (
        <ActivityIndicator
          size="small"
          color={primary ? colors.onPrimary : colors.primary}
        />
      ) : (
        <Animated.View style={tap.style}>
          <Icon size={22} color={color} fill={filled ? color : 'none'} />
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    // Clips the fly animation's icon at the button's edge.
    overflow: 'hidden',
  },
  roundPressed: { backgroundColor: colors.primarySoft },
  roundPrimary: { backgroundColor: colors.primary },
  roundPrimaryPressed: { backgroundColor: colors.primaryPressed },
  roundDisabled: { opacity: 0.6 },
});
