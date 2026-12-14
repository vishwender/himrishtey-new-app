import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing, typography } from '../theme';

// A short message at the bottom of the screen with an optional Undo
// button, e.g. "Interest sent · Undo". The screen decides how long it
// stays. Screen readers hear the message when it appears.
export default function UndoBar({ message, onUndo, busy = false, style }) {
  return (
    <View
      style={[styles.bar, style]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <Text style={styles.message} numberOfLines={2}>
        {message}
      </Text>
      {onUndo ? (
        busy ? (
          <ActivityIndicator color={colors.onPrimary} />
        ) : (
          <Pressable
            onPress={onUndo}
            accessibilityRole="button"
            accessibilityLabel="Undo"
            hitSlop={spacing.sm}
            style={styles.undo}
          >
            <Text style={styles.undoText}>Undo</Text>
          </Pressable>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.heading,
  },
  message: { ...typography.body, color: colors.onPrimary, flex: 1 },
  undo: { minHeight: 44, justifyContent: 'center' },
  undoText: { ...typography.label, color: colors.onPrimary },
});
