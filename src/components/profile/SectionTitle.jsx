import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  GraduationCap,
  Heart,
  Leaf,
  MapPin,
  MoonStar,
  Phone,
  Sparkles,
  User,
  UserRound,
  Users,
} from 'lucide-react-native';

import {
  colors,
  iconColor,
  iconTone,
  radius,
  spacing,
  typography,
} from '../../theme';

// Icons for the profile detail cards, by card title, shared by My Profile
// and the member profile so both match (and match the Edit Profile hub).
export const SECTION_ICONS = {
  'About Me': UserRound,
  'Personal Details': User,
  'Religion & Community': Sparkles,
  'Astro & Kundli Details': MoonStar,
  'Education & Career': GraduationCap,
  Location: MapPin,
  'Family Details': Users,
  Lifestyle: Leaf,
  'Partner Preferences': Heart,
  'Contact Details': Phone,
};

// A profile card's title with its icon in a tinted square before it; a
// title without an icon is drawn alone. `icon` (a lucide icon component)
// replaces the default, e.g. a lock while contact details are locked. The
// title is a screen reader header.
export default function SectionTitle({ title, icon, style }) {
  const Icon = icon || SECTION_ICONS[title];
  return (
    <View style={[styles.row, style]}>
      {Icon ? (
        <View
          style={[styles.icon, { backgroundColor: iconTone(Icon).soft }]}
          testID="section-icon"
        >
          <Icon size={18} color={iconColor(Icon)} />
        </View>
      ) : null}
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  title: { ...typography.heading, color: colors.heading, flexShrink: 1 },
});
