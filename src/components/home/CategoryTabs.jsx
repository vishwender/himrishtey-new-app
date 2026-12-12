import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BadgeCheck, Clock, MapPin, Sparkles } from 'lucide-react-native';

import { colors, spacing, typography } from '../../theme';

const ICONS = {
  matches: Sparkles,
  recent: Clock,
  verified: BadgeCheck,
  nearby: MapPin,
};

// One row of category tabs (Matches, Recent, Verified, Near Me).
// tabs: [{id, short}], selected: id, onSelect(id).
export default function CategoryTabs({ tabs, selected, onSelect }) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {tabs.map(tab => {
        const active = tab.id === selected;
        const Icon = ICONS[tab.id];
        const color = active ? colors.primary : colors.textSecondary;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onSelect(tab.id)}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityLabel={tab.short}
            accessibilityState={{ selected: active }}
          >
            {Icon ? <Icon size={24} color={color} /> : null}
            <Text style={[styles.label, { color }]}>{tab.short}</Text>
            <View
              style={[styles.underline, active && styles.activeUnderline]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.surface,
  },
  tab: { flex: 1, alignItems: 'center', gap: spacing.xs, minHeight: 48 },
  label: typography.caption,
  underline: { height: 3, width: '80%', backgroundColor: 'transparent' },
  activeUnderline: { backgroundColor: colors.primary },
});
