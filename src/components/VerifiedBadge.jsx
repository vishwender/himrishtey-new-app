import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';

import { colors, ICON_TONES, radius, spacing, typography } from '../theme';

// "Verified" pill for member photos: see-through dark fill with a thin
// pink outline (as on MatchBadge and the tinted ProfileIdBadge), a green
// circle with a white tick, and white text, so it reads on any photo.
export default function VerifiedBadge({ style }) {
  return (
    <View
      style={[styles.badge, style]}
      accessible
      accessibilityLabel="Verified profile"
    >
      <View style={styles.icon}>
        <Check size={11} color={colors.white} strokeWidth={3.5} />
      </View>
      <Text style={styles.text}>Verified</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryTintBorder,
    backgroundColor: colors.scrim,
  },
  icon: {
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ICON_TONES.verified.color,
  },
  text: {
    ...typography.button,
    fontSize: 14,
    lineHeight: 18,
    color: colors.white,
  },
});
