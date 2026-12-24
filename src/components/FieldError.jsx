import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CircleAlert } from 'lucide-react-native';

import { ICON_STROKE, colors, spacing, typography } from '../theme';

// The message under a field that has an error: an alert icon and red text,
// announced by screen readers when it appears. Renders nothing unless
// message is a non-empty string, so a field can pass `error={true}` to be
// highlighted without a message of its own (e.g. one of a row of fields
// sharing a message below the row).
export default function FieldError({ message, style }) {
  if (typeof message !== 'string' || !message) {
    return null;
  }
  return (
    <View style={[styles.row, style]} accessibilityLiveRegion="polite">
      <CircleAlert
        size={14}
        color={colors.error}
        strokeWidth={ICON_STROKE.small}
        style={styles.icon}
      />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

// Field outline while it has an error: thicker red border, light red fill.
export const fieldErrorStyle = {
  borderWidth: 2,
  borderColor: colors.error,
  backgroundColor: colors.errorSoft,
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  icon: { marginTop: 2 },
  text: { ...typography.caption, color: colors.error, flex: 1 },
});
