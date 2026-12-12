import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import AppSelect from './AppSelect';
import AppTextInput from './AppTextInput';
import { colors, spacing, typography } from '../theme';

// A state or city: a dropdown of `list` ([{id, name}], from usePlaces), a
// spinner while it loads, or a typed name when the API has no list for it.
export default function PlaceField({
  label,
  value,
  list,
  loading,
  onSelect,
  onType,
  error,
}) {
  if (loading) {
    return (
      <View style={styles.loading}>
        <Text style={styles.label}>{label}</Text>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (list && list.length > 0) {
    return (
      <AppSelect
        label={label}
        value={value}
        options={list.map(p => p.name)}
        onChange={onSelect}
        error={error}
      />
    );
  }
  return (
    <AppTextInput
      label={label}
      placeholder={`Enter ${label.toLowerCase()}`}
      value={value}
      onChangeText={onType}
      autoCapitalize="words"
      error={error}
    />
  );
}

const styles = StyleSheet.create({
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs },
  loading: { marginBottom: spacing.lg },
});
