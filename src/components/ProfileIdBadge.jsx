import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IdCard } from 'lucide-react-native';

import { colors, iconColor, radius, spacing, typography } from '../theme';

// Profile ID pill for member photos, in the same style as MatchBadge:
// white, with a crimson ID-card icon and the ID in dark text.
// showIcon={false} leaves the icon out (the Discover, Search and Activities
// cards). `tinted` draws it as the app's profile ID pill instead: crimson
// text on a pink tint with a pink outline (as on the Account profile card),
// with 1 px less padding so the outline keeps the pill the same size.
export default function ProfileIdBadge({
  profileId,
  showIcon = true,
  tinted = false,
  style,
}) {
  return (
    <View
      style={[
        styles.badge,
        !showIcon && styles.textOnly,
        tinted && styles.tinted,
        tinted && (showIcon ? styles.tintedPadIcon : styles.tintedPad),
        style,
      ]}
      accessible
      accessibilityLabel={`Profile ID: ${profileId}`}
    >
      {showIcon ? (
        <IdCard size={16} color={iconColor(IdCard)} strokeWidth={2.25} />
      ) : null}
      <Text style={[styles.text, tinted && styles.tintedText]}>
        {profileId}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingLeft: spacing.sm + 2,
    paddingRight: spacing.md,
    paddingVertical: spacing.xs + 1,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  textOnly: { paddingLeft: spacing.md },
  tinted: {
    borderWidth: 1,
    borderColor: colors.primaryTintBorder,
    backgroundColor: colors.primaryTint,
  },
  tintedPad: {
    paddingLeft: spacing.md - 1,
    paddingRight: spacing.md - 1,
    paddingVertical: spacing.xs,
  },
  tintedPadIcon: {
    paddingLeft: spacing.sm + 1,
    paddingRight: spacing.md - 1,
    paddingVertical: spacing.xs,
  },
  tintedText: { color: colors.primary },
  text: {
    ...typography.button,
    fontSize: 14,
    lineHeight: 18,
    color: colors.text,
  },
});
