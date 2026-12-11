import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';

import { colors, radius, spacing, typography } from '../theme';
import { normalizeOptions } from './AppSelect';

// Pick-one buttons for short option lists, a drop-in for AppSelect: same
// label, value, options (strings or {value, label}), onChange and error.
// The pills wrap onto as many lines as they need; the selected one is
// crimson with a tick. Screen readers get a radio group.
export default function AppChipGroup({
  label,
  value,
  options,
  onChange,
  error,
  style,
}) {
  const items = useMemo(() => normalizeOptions(options), [options]);

  return (
    <View style={[styles.wrapper, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={styles.chips}
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
      >
        {items.map(item => {
          const selected = item.value === value;
          return (
            <Pressable
              key={String(item.value)}
              onPress={() => onChange(item.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected, checked: selected }}
              accessibilityLabel={item.label}
              style={({ pressed }) => [
                styles.chip,
                selected && styles.chipSelected,
                error && !value && styles.chipError,
                pressed && !selected && styles.chipPressed,
              ]}
            >
              {selected ? (
                <Check size={16} color={colors.onPrimary} strokeWidth={2.5} />
              ) : null}
              <Text
                style={[styles.chipText, selected && styles.chipTextSelected]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.lg },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipError: { borderColor: colors.error },
  chipPressed: { backgroundColor: colors.primarySoft },
  chipText: { ...typography.label, color: colors.text },
  chipTextSelected: { color: colors.onPrimary },
  error: { ...typography.caption, color: colors.error, marginTop: spacing.xs },
});
