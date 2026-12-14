import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IdCard } from 'lucide-react-native';

import { colors, iconColor, radius, spacing, typography } from '../theme';

// Profile ID pill for member photos, in the same style as MatchBadge:
// white, with a crimson ID-card icon and the ID in dark text.
export default function ProfileIdBadge({ profileId, style }) {
  return (
    <View
      style={[styles.badge, style]}
      accessible
      accessibilityLabel={`Profile ID: ${profileId}`}
    >
      <IdCard size={16} color={iconColor(IdCard)} strokeWidth={2.25} />
      <Text style={styles.text}>{profileId}</Text>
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
  text: {
    ...typography.button,
    fontSize: 14,
    lineHeight: 18,
    color: colors.text,
  },
});
