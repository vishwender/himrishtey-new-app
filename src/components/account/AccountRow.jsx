import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ChevronRight } from 'lucide-react-native';

import {
  colors,
  ICON_ROLES,
  iconTone,
  radius,
  spacing,
  typography,
} from '../../theme';

// One row of the Account tab's link lists: icon, title, subtitle and a
// chevron. Without onPress the row is not built yet: it shows "Coming soon"
// and is announced as disabled. `danger` colours the title (Log out);
// `loading` swaps the chevron for a spinner; `note` adds a highlighted line
// under the subtitle (Edit Profile: what is still missing).
export default function AccountRow({
  icon: Icon,
  title,
  subtitle,
  onPress,
  danger = false,
  loading = false,
  note,
}) {
  const available = typeof onPress === 'function';
  // The icon keeps its own colour (iconColors) and a matching tint; a row
  // not built yet is grey.
  const tone = iconTone(Icon);
  return (
    <Pressable
      onPress={onPress}
      disabled={!available || loading}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={
        available ? [subtitle, note].filter(Boolean).join('. ') : 'Coming soon'
      }
      accessibilityState={{ disabled: !available || loading, busy: loading }}
    >
      <View
        style={[
          styles.icon,
          { backgroundColor: available ? tone.soft : colors.surfaceSoft },
        ]}
      >
        {Icon ? (
          <Icon
            size={22}
            color={available ? tone.color : ICON_ROLES.disabled}
          />
        ) : null}
      </View>
      <View style={styles.fill}>
        <Text
          style={[
            styles.title,
            danger && styles.danger,
            !available && styles.muted,
          ]}
        >
          {title}
        </Text>
        {available ? (
          subtitle ? (
            <Text style={styles.subtitle}>{subtitle}</Text>
          ) : null
        ) : (
          <Text style={styles.subtitle}>Coming soon</Text>
        )}
        {available && note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
      {loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : available ? (
        <ChevronRight size={20} color={ICON_ROLES.navigation} />
      ) : null}
    </Pressable>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: spacing.md,
  },
  pressed: { opacity: 0.7 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  fill: { flex: 1 },
  title: { ...typography.label, color: colors.heading },
  danger: { color: colors.error },
  muted: { color: colors.textSecondary },
  subtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  note: {
    ...typography.caption,
    fontFamily: typography.label.fontFamily,
    color: colors.primary,
    marginTop: spacing.xs,
  },
});
