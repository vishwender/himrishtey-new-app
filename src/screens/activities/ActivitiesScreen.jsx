import React from 'react';
import { StyleSheet, Text } from 'react-native';

import Screen from '../../components/Screen';
import { colors, spacing, typography } from '../../theme';

// Placeholder: build with the new design and API.
export default function ActivitiesScreen() {
  return (
    <Screen>
      <Text style={styles.title}>Activities</Text>
      <Text style={styles.body}>Coming soon.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.title,
    color: colors.heading,
    marginBottom: spacing.sm,
  },
  body: { ...typography.body, color: colors.textSecondary },
});
