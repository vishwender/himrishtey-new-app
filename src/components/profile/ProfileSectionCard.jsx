import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, shadows, spacing, typography } from '../../theme';
import ScrollReveal from './ScrollReveal';
import SectionTitle from './SectionTitle';

// One detail card of a profile (the member profile and My Profile): the
// title with its icon (SectionTitle), an optional `action` on its right
// (My Profile's pencil), a line (TitleDivider), the description, then label/value rows. With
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
    <View style={styles.card} testID="section-card">
      <View style={styles.head}>
        <View style={styles.title}>
          <SectionTitle title={title} />
        </View>
        {action}
      </View>
      <TitleDivider />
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

// A profile's sections (the member profile and My Profile), a card each,
// rising into view one by one. `renderAction(section)` gives a section's
// `action`; other props go to every section.
export function ProfileSections({ sections, renderAction, ...props }) {
  return sections.map(section => (
    <ScrollReveal key={section.key}>
      <ProfileSectionCard
        title={section.title}
        description={section.description}
        rows={section.rows}
        emptyText={section.emptyText}
        action={renderAction?.(section)}
        {...props}
      />
    </ScrollReveal>
  ));
}

// The line between a profile card's title and its content, also in
// ProfileHighlights and ContactDetails.
export function TitleDivider() {
  return <View style={styles.titleDivider} testID="title-divider" />;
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
  titleDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
  description: { ...typography.body, color: colors.text },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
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
