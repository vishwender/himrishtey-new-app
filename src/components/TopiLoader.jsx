import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '../theme';
import TopiSpinner from './TopiSpinner';

// What a screen shows while it has nothing else to show yet: the turning
// topi with a short line under it. Buttons, rows and cards keep the small
// ActivityIndicator. The screen places it.
export default function TopiLoader({ message, style, onLayout }) {
  return (
    <View style={[styles.loader, style]} onLayout={onLayout}>
      <TopiSpinner />
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loader: { alignItems: 'center', gap: spacing.md },
  message: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
