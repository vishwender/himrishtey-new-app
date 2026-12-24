import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ChevronRight } from 'lucide-react-native';

import DuotoneIcon from '../DuotoneIcon';
import useTapAnimation, { TAP_ANIMATIONS } from '../tapMotion';
import useReduceMotion from '../../hooks/useReduceMotion';
import {
  colors,
  ICON_ROLES,
  iconTone,
  radius,
  spacing,
  typography,
} from '../../theme';

// How soon a row with `iconAnimation="shake"` runs its onPress: its screen
// opens while the icon is still shaking (the shake goes on as it slides in),
// and taps meanwhile are ignored, as members tend to tap several times.
export const ROW_OPEN_DELAY = 200;

// One row of the Account tab's link lists: icon, title, subtitle and a
// chevron. Without onPress the row is not built yet: it shows "Coming soon"
// and is announced as disabled. `danger` colours the title (Log out);
// `loading` swaps the chevron for a spinner; `note` adds a softly
// highlighted line under the subtitle, starting with `noteLabel` in bold
// (Edit Profile: "To complete: …", what is still missing), and
// `optionalNote` a plain grey line under that (fields worth filling that are
// not needed). `iconAnimation` (a tapMotion name, e.g. shake) plays on the
// icon when the row is tapped, and onPress runs `pressDelay` ms later (by
// default once it has played; at once with Remove animations on); taps
// during that wait do nothing more (the Edit Profile hub).
export default function AccountRow({
  icon: Icon,
  title,
  subtitle,
  onPress,
  danger = false,
  loading = false,
  note,
  noteLabel,
  optionalNote,
  iconAnimation,
  pressDelay,
}) {
  const available = typeof onPress === 'function';
  const tap = useTapAnimation(iconAnimation);
  const reduceMotion = useReduceMotion();
  const pressTimer = useRef(null);
  useEffect(() => () => clearTimeout(pressTimer.current), []);
  const handlePress = event => {
    if (!iconAnimation || reduceMotion) {
      onPress?.(event);
      return;
    }
    if (pressTimer.current) {
      return;
    }
    tap.play();
    pressTimer.current = setTimeout(() => {
      pressTimer.current = null;
      onPress?.(event);
    }, pressDelay ?? TAP_ANIMATIONS[iconAnimation]?.duration ?? 0);
  };
  // The icon keeps its own colour (iconColors) and a matching tint; a row
  // not built yet is grey.
  const tone = iconTone(Icon);
  return (
    <Pressable
      onPress={handlePress}
      disabled={!available || loading}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={
        available
          ? [
              subtitle,
              note && [noteLabel, note].filter(Boolean).join(': '),
              optionalNote,
            ]
              .filter(Boolean)
              .join('. ')
          : 'Coming soon'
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
          <Animated.View style={tap.style}>
            <DuotoneIcon
              icon={Icon}
              size={22}
              color={available ? tone.color : ICON_ROLES.disabled}
            />
          </Animated.View>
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
        {available && note ? (
          <View style={styles.noteBox}>
            <Text style={styles.note}>
              {noteLabel ? (
                <Text style={styles.noteLabel}>{`${noteLabel}: `}</Text>
              ) : null}
              {note}
            </Text>
          </View>
        ) : null}
        {available && optionalNote ? (
          <Text style={styles.optional}>{optionalNote}</Text>
        ) : null}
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
  noteBox: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
  },
  note: { ...typography.caption, color: colors.text },
  noteLabel: { fontFamily: typography.label.fontFamily },
  optional: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
});
