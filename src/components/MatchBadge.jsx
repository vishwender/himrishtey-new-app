import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Heart } from 'lucide-react-native';

import { colors, iconColor, spacing } from '../theme';
import { photoPill, photoPillText } from './photoPill';

// "78% Match" pill for member photos: a white photoPill, as the profile ID
// opposite it, with a solid heart and the text in crimson.
// percent: a whole number (see matchPercent in discoverFeed.js).
export default function MatchBadge({ percent, style }) {
  return (
    <View
      style={[styles.badge, style]}
      accessible
      accessibilityLabel={`${percent}% match`}
    >
      <Heart size={14} color={iconColor(Heart)} fill={iconColor(Heart)} />
      <Text style={styles.text}>{`${percent}% Match`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { ...photoPill, paddingLeft: spacing.sm },
  text: { ...photoPillText, color: colors.primary },
});
