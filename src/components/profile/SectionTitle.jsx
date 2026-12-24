import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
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

import DuotoneIcon from '../DuotoneIcon';
import useReduceMotion from '../../hooks/useReduceMotion';
import { colors, iconTone, radius, spacing, typography } from '../../theme';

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
// title is a screen reader header. `popIn` (ms, or true for 0) springs the
// icon's square in from small with a little twist that long after it is
// first drawn (Search's filter cards); none with Remove animations on.
export default function SectionTitle({ title, icon, style, popIn }) {
  const Icon = icon || SECTION_ICONS[title];
  const iconStyle = usePopIn(popIn);
  return (
    <View style={[styles.row, style]}>
      {Icon ? (
        <Animated.View
          style={[
            styles.icon,
            { backgroundColor: iconTone(Icon).soft },
            iconStyle,
          ]}
          testID="section-icon"
        >
          <DuotoneIcon icon={Icon} size={18} />
        </Animated.View>
      ) : null}
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

// The icon's pop-in: from 40% size and turned -25°, springing to rest after
// `delay` ms (popIn). Undefined when not asked for.
function usePopIn(popIn) {
  const reduceMotion = useReduceMotion();
  const enabled = popIn !== undefined && popIn !== false;
  const delay = typeof popIn === 'number' ? popIn : 0;
  const t = useRef(new Animated.Value(enabled ? 0 : 1)).current;
  const played = useRef(false);
  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    // Remove animations is read after the first render: jump to rest then.
    if (reduceMotion) {
      t.stopAnimation();
      t.setValue(1);
      return undefined;
    }
    if (played.current) {
      return undefined;
    }
    played.current = true;
    const animation = Animated.sequence([
      Animated.delay(delay),
      Animated.spring(t, {
        toValue: 1,
        friction: 4,
        tension: 140,
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return undefined;
  }, [enabled, delay, reduceMotion, t]);
  useEffect(() => () => t.stopAnimation(), [t]);
  if (!enabled) {
    return undefined;
  }
  return {
    transform: [
      { scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
      {
        rotate: t.interpolate({
          inputRange: [0, 1],
          outputRange: ['-25deg', '0deg'],
        }),
      },
    ],
  };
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
