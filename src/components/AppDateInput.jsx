import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Calendar } from 'lucide-react-native';

import { colors, radius, spacing, typography } from '../theme';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const pad = n => String(n).padStart(2, '0');

// 'YYYY-MM-DD' <-> local Date (no time zone shift).
export function parseDate(value) {
  if (!value) {
    return null;
  }
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}`;
}

// '1998-01-15' -> '15 Jan 1998'.
export function displayDate(value) {
  const date = parseDate(value);
  return date
    ? `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
    : '';
}

// A field that opens Android's date dialog (day / month / year wheels).
// value and onChange use 'YYYY-MM-DD' ('' when empty). minimumDate and
// maximumDate limit the dialog; defaultDate is where it opens when empty.
// Android only, like the rest of the app for now.
export default function AppDateInput({
  label,
  value,
  onChange,
  minimumDate,
  maximumDate,
  defaultDate,
  placeholder = 'Select date',
  error,
  style,
}) {
  const shown = displayDate(value);

  const open = () => {
    DateTimePickerAndroid.open({
      value: parseDate(value) ?? defaultDate ?? maximumDate ?? new Date(),
      mode: 'date',
      display: 'spinner',
      minimumDate,
      maximumDate,
      // In spinner mode the library paints the buttons in the theme's text
      // colour (not colorAccent), so the crimson has to be passed here.
      positiveButton: { label: 'OK', textColor: colors.primary },
      negativeButton: { label: 'Cancel', textColor: colors.primary },
      onChange: (event, date) => {
        if (event.type === 'set' && date) {
          onChange(formatDate(date));
        }
      },
    });
  };

  return (
    <View style={[styles.wrapper, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${label || 'Date'}, ${shown || 'not set'}`}
        accessibilityHint="Opens a date picker"
        style={({ pressed }) => [
          styles.field,
          pressed && styles.fieldPressed,
          error && styles.fieldError,
        ]}
      >
        <Calendar size={20} color={colors.textSecondary} />
        <Text style={[styles.value, !shown && styles.placeholder]}>
          {shown || placeholder}
        </Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: spacing.lg },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  fieldPressed: { borderColor: colors.primary },
  fieldError: { borderColor: colors.error },
  value: { ...typography.body, color: colors.text, flex: 1 },
  placeholder: { color: colors.textSecondary },
  error: { ...typography.caption, color: colors.error, marginTop: spacing.xs },
});
