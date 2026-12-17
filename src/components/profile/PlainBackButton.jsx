import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';

import { colors, ICON_ROLES } from '../../theme';

const SIZE = 48;

// The back arrow for a profile screen's loading and error states, which
// have no photo to carry ProfileHero's back button (these screens have no
// header). Place it inside a safe area with a top edge.
export default function PlainBackButton({ onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Go back"
      android_ripple={{
        color: colors.primarySoft,
        borderless: true,
        radius: SIZE / 2,
      }}
      style={styles.back}
    >
      <ArrowLeft size={24} color={ICON_ROLES.chrome} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: {
    width: SIZE,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
