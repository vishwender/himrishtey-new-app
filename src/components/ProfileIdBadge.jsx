import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';
import { photoPill, photoPillText } from './photoPill';

// Profile ID pill of the member cards: a white photoPill, as MatchBadge
// opposite it on Discover, with the ID in the headings' indigo. `outlined`
// adds the cards' pale outline, for a white card (the Activities cards),
// where the shadow alone hardly shows. The Account tab and Profile
// Highlights draw their own pink one.
export default function ProfileIdBadge({ profileId, outlined = false, style }) {
  return (
    <View
      style={[styles.badge, outlined && styles.outlined, style]}
      accessible
      accessibilityLabel={`Profile ID: ${profileId}`}
    >
      <Text style={styles.text}>{profileId}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: photoPill,
  // 1 dp less padding, so the outline does not make it taller.
  outlined: {
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: photoPill.paddingHorizontal - 1,
    paddingVertical: photoPill.paddingVertical - 1,
  },
  text: { ...photoPillText, letterSpacing: 0.3, color: colors.heading },
});
