import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronRight } from 'lucide-react-native';

import Screen from '../../components/Screen';
import {
  brand,
  colors,
  ICON_ROLES,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import { licenceEntries, missingLicenceText } from './aboutView';
import licences from './licences.json';

// One package or font: its name, version and licence; tapping it shows or
// hides the licence text (selectable).
function LicenceItem({ item, open, onToggle }) {
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <View style={styles.card}>
      <Pressable
        onPress={onToggle}
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, ${item.details}`}
        accessibilityHint={open ? 'Hides its licence' : 'Shows its licence'}
        accessibilityState={{ expanded: open }}
      >
        <View style={styles.fill}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.details}>{item.details}</Text>
        </View>
        <Chevron size={20} color={ICON_ROLES.navigation} />
      </Pressable>
      {open ? (
        <Text style={styles.text} selectable>
          {item.text || missingLicenceText(item.licence)}
        </Text>
      ) : null}
    </View>
  );
}

// Open source licences (signed-in stack, from About): the packages bundled
// into the app and its fonts, from licences.json, written by
// scripts/make-licences.js. Several can be open at once.
export default function LicencesScreen() {
  const entries = useMemo(() => licenceEntries(licences), []);
  const [open, setOpen] = useState(() => new Set());
  const toggle = key =>
    setOpen(current => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <FlatList
        data={entries}
        keyExtractor={item => item.key}
        extraData={open}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.intro}>
            <Text style={styles.title} accessibilityRole="header">
              Open Source Licences
            </Text>
            <Text style={styles.muted}>
              {brand.name} is built with these open-source packages and fonts.
              Tap one to read its licence.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <LicenceItem
            item={item}
            open={open.has(item.key)}
            onToggle={() => toggle(item.key)}
          />
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  intro: { marginBottom: spacing.sm },
  title: { ...typography.title, color: colors.heading },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  card: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: spacing.md,
  },
  pressed: { opacity: 0.7 },
  fill: { flex: 1 },
  name: { ...typography.label, color: colors.heading },
  details: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  text: {
    ...typography.caption,
    color: colors.text,
    paddingBottom: spacing.lg,
  },
});
