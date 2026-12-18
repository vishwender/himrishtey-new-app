import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, shadows, spacing, typography } from '../../theme';
import SectionTitle from './SectionTitle';

// One detail card of a profile (the member profile and My Profile): the
// title with its icon (SectionTitle), an optional `action` on its right
// (My Profile's pencil), the description, then label/value rows. With
// neither description nor rows it shows `emptyText`. `selectable` lets the
// member copy their own values.
export default function ProfileSectionCard({
  title,
  description,
  rows = [],
  action,
  emptyText,
  selectable = false,
}) {
  const empty = !description && !rows.length;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.title}>
          <SectionTitle title={title} />
        </View>
        {action}
      </View>
      {description ? (
        <Text selectable={selectable} style={styles.description}>
          {description}
        </Text>
      ) : null}
      {rows.map(row => (
        <View key={row.label} style={styles.row}>
          <Text style={styles.rowLabel}>{row.label}</Text>
          <Text selectable={selectable} style={styles.rowValue}>
            {row.value}
          </Text>
        </View>
      ))}
      {empty && emptyText ? (
        <Text style={styles.empty}>{emptyText}</Text>
      ) : null}
    </View>
  );
}

export const cardStyle = {
  gap: spacing.sm,
  padding: spacing.lg,
  borderRadius: radius.lg,
  borderWidth: 1,
  borderColor: colors.border,
  backgroundColor: colors.surface,
  ...shadows.card,
};

const styles = StyleSheet.create({
  card: cardStyle,
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
  description: { ...typography.body, color: colors.text },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rowLabel: { ...typography.body, color: colors.textSecondary },
  rowValue: {
    ...typography.label,
    color: colors.text,
    flexShrink: 1,
    textAlign: 'right',
  },
  empty: { ...typography.body, color: colors.textSecondary },
});
