import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IdCard } from 'lucide-react-native';

import { colors, iconColor, radius, spacing, typography } from '../theme';

// Profile ID pill for member photos, in the same style as MatchBadge:
// white, with a crimson ID-card icon and the ID in dark text.
// showIcon={false} leaves the icon out (the Discover and Search cards).
export default function ProfileIdBadge({ profileId, showIcon = true, style }) {
  return (
    <View
      style={[styles.badge, !showIcon && styles.textOnly, style]}
      accessible
      accessibilityLabel={`Profile ID: ${profileId}`}
    >
      {showIcon ? (
        <IdCard size={16} color={iconColor(IdCard)} strokeWidth={2.25} />
      ) : null}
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
  textOnly: { paddingLeft: spacing.md },
  text: {
    ...typography.button,
    fontSize: 14,
    lineHeight: 18,
    color: colors.text,
  },
});
