import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { Heart } from 'lucide-react-native';

import DuotoneIcon from './DuotoneIcon';
import { colors, spacing } from '../theme';

const LINE_SHARE = 0.18; // of the screen width, like the website's 18vw
const LINE_MIN = 60;
const LINE_MAX = 120;

// Section ornament from himrishtey.com: a heart between two thin lines that
// fade in towards it. Decorative only, so screen readers skip it.
export default function Ornament({ style }) {
  const { width } = useWindowDimensions();
  const lineWidth = Math.min(Math.max(width * LINE_SHARE, LINE_MIN), LINE_MAX);

  return (
    <View
      style={[styles.row, style]}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      testID="ornament"
    >
      <View style={[styles.line, styles.fadeIn, { width: lineWidth }]} />
      <DuotoneIcon icon={Heart} size={20} />
      <View style={[styles.line, styles.fadeOut, { width: lineWidth }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  line: { height: 1 },
  fadeIn: {
    backgroundImage: `linear-gradient(to right, transparent, ${colors.primary})`,
  },
  fadeOut: {
    backgroundImage: `linear-gradient(to right, ${colors.primary}, transparent)`,
  },
});
