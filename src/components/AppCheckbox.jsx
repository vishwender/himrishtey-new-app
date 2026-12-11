import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';

import { colors, radius, spacing, typography } from '../theme';

const BOX_SIZE = 22;

// A checkbox with its label beside it; tapping either toggles it. children is
// the label: a string, or elements laid out in a wrapping row (e.g. words and
// a pressable link, which opens the link instead of toggling). error shows
// below, like AppTextInput.
export default function AppCheckbox({
  checked,
  onChange,
  children,
  error,
  accessibilityLabel,
  style,
}) {
  return (
    <View style={[styles.wrapper, style]}>
      <Pressable
        onPress={() => onChange(!checked)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={accessibilityLabel}
        hitSlop={spacing.xs}
        style={styles.row}
      >
        <View
          style={[
            styles.box,
            checked && styles.boxChecked,
            error && !checked && styles.boxError,
          ]}
        >
          {checked ? (
            <Check size={16} color={colors.onPrimary} strokeWidth={3} />
          ) : null}
        </View>
        {typeof children === 'string' ? (
          <Text style={styles.label}>{children}</Text>
        ) : (
          <View style={styles.labelRow}>{children}</View>
        )}
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  box: {
    width: BOX_SIZE,
    height: BOX_SIZE,
    marginTop: 1,
    borderRadius: radius.sm / 2,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  boxError: { borderColor: colors.error },
  label: { ...typography.body, color: colors.text, flex: 1 },
  labelRow: { flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  error: { ...typography.caption, color: colors.error, marginTop: spacing.xs },
});
