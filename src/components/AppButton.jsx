import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, radius, spacing, typography } from '../theme';

// variant: 'primary' (filled crimson), 'secondary' (crimson outline) or
// 'glass' (see-through white with a white outline, for use over photos).
// size: 'regular' (52 dp) or 'small' (44 dp, smaller text and icon).
// icon is an optional lucide icon component shown before the title;
// iconFilled draws it solid (for an on state, e.g. Shortlisted).
export default function AppButton({
  title,
  icon: Icon,
  iconFilled = false,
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

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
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
      {loading ? (
        <ActivityIndicator color={tint} />
      ) : (
        <View style={styles.content}>
          {Icon ? (
            <Icon
              size={small ? 16 : 18}
              color={tint}
              fill={iconFilled ? tint : 'none'}
            />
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
