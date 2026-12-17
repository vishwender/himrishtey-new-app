import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { colors, iconColor, radius } from '../../theme';

// A round icon button over a profile photo (ProfileHero). `primary`:
// crimson with a white icon (Send Interest); otherwise white with the icon
// in its own colour (or `color`, for a role colour such as the back arrow's),
// `filled` for an on state (Shortlisted, Liked). The label is read by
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
  onPress,
}) {
  const color = primary ? colors.onPrimary : iconTint || iconColor(Icon);
  return (
    <Pressable
      onPress={onPress}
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
      {busy ? (
        <ActivityIndicator
          size="small"
          color={primary ? colors.onPrimary : colors.primary}
        />
      ) : (
        <Icon size={22} color={color} fill={filled ? color : 'none'} />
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
  },
  roundPressed: { backgroundColor: colors.primarySoft },
  roundPrimary: { backgroundColor: colors.primary },
  roundPrimaryPressed: { backgroundColor: colors.primaryPressed },
  roundDisabled: { opacity: 0.6 },
});
