import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { IdCard } from 'lucide-react-native';

import { colors, iconColor, spacing } from '../theme';
import { photoPill, photoPillText } from './photoPill';

// Profile ID pill. Over a member card's photo (Discover, Search) it is a
// white photoPill, as MatchBadge opposite it, with the ID in the headings'
// indigo. `tinted` draws it as the app's profile ID pill instead: crimson
// text on a pink tint with a pink outline, slim (24 dp tall, 13 pt
// semi-bold), as on the Account profile card (the Activities cards).
// showIcon={false} leaves the crimson ID-card icon out.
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
  badge: photoPill,
  tinted: {
    borderWidth: 1,
    borderColor: colors.primaryTintBorder,
    backgroundColor: colors.primaryTint,
    elevation: 0,
    shadowOpacity: 0,
  },
  tintedPad: { paddingVertical: 3 },
  tintedPadIcon: {
    paddingLeft: spacing.sm,
    paddingVertical: 3,
  },
  tintedText: {
    lineHeight: 16,
    color: colors.primaryTintText,
  },
  text: {
    ...photoPillText,
    letterSpacing: 0.3,
    color: colors.heading,
  },
});
