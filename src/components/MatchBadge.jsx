import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Heart } from 'lucide-react-native';

import { colors, iconColor, radius, spacing, typography } from '../theme';

// "78% Match" pill for member photos: white with a pink outline (the tinted
// ProfileIdBadge's, which sits opposite), with a crimson outlined heart,
// the percentage in bold crimson and "Match" in dark text.
// percent: a whole number (see matchPercent in discoverFeed.js).
export default function MatchBadge({ percent, style }) {
  return (
    <View
      style={[styles.badge, style]}
      accessible
      accessibilityLabel={`${percent}% match`}
    >
      <Heart size={16} color={iconColor(Heart)} strokeWidth={2.25} />
      <Text style={styles.text}>
        <Text style={styles.percent}>{`${percent}%`}</Text> Match
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    // 1 px less than ProfileIdBadge's, for the outline.
    paddingLeft: spacing.sm + 1,
    paddingRight: spacing.md - 1,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryTintBorder,
    backgroundColor: colors.surface,
  },
  text: {
    ...typography.button,
    fontSize: 14,
    lineHeight: 18,
    color: colors.text,
  },
  percent: {
    ...typography.title,
    fontSize: 14,
    lineHeight: 18,
    color: colors.primary,
  },
});
