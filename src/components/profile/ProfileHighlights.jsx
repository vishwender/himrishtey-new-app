import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import {
  Briefcase,
  GraduationCap,
  HeartHandshake,
  IdCard,
  Sparkles,
  Users,
} from 'lucide-react-native';

import DuotoneIcon from '../DuotoneIcon';
import useReduceMotion from '../../hooks/useReduceMotion';
import { inRows } from '../../screens/profile/memberProfile';
import {
  ICON_TONES,
  colors,
  iconTone,
  radius,
  spacing,
  typography,
} from '../../theme';
import SectionTitle from './SectionTitle';

// Last-seen pill colours by lastSeenInfo's tone: green as on the ACTIVE
// pills, gold.
const LAST_SEEN_TONES = {
  recent: { color: colors.success, fill: ICON_TONES.verified.soft },
  week: { color: colors.accentText, fill: colors.accentSoft },
};

// One pulse of the "Active today" dot's ring, then a pause.
const PULSE_TIME = 1400;
const PULSE_PAUSE = 600;

// Icons of the "at a glance" facts, by glanceFacts key.
const FACT_ICONS = {
  marital: HeartHandshake,
  religion: Sparkles,
  caste: Users,
  education: GraduationCap,
  profession: Briefcase,
};

// The Profile Highlights card (the member profile and My Profile): a title
// with the IdCard icon, a line, then `facts` from glanceFacts two a row,
// each with its icon in a tinted square, a caption label and the value.
// `profileId` is shown at the end of the title row, highlighted (staff and
// members work with it). `lastSeen` (the member profile only: lastSeenInfo)
// is a pill between the line and the facts. Nothing when there are neither
// facts nor an ID.
export default function ProfileHighlights({
  facts,
  profileId,
  lastSeen,
  style,
}) {
  if (!facts?.length && !profileId) {
    return null;
  }
  return (
    <View style={style}>
      <View style={styles.head}>
        <SectionTitle
          title="Profile Highlights"
          icon={IdCard}
          style={styles.title}
        />
        {profileId ? <ProfileIdPill profileId={profileId} /> : null}
      </View>
      <View style={styles.separator} />
      {lastSeen ? <LastSeenPill info={lastSeen} /> : null}
      <View style={styles.facts}>
        {inRows(facts).map(row => (
          <View key={row[0].key} style={styles.factRow}>
            {row.map(fact => (
              <Fact key={fact.key} fact={fact} />
            ))}
            {row.length < 2 ? <View style={styles.fact} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

// The profile ID, in crimson on a pink tint with a deeper pink outline (as
// on the Account tab's profile card); long-press the ID to copy it.
function ProfileIdPill({ profileId }) {
  return (
    <View style={styles.idPill}>
      <Text
        selectable
        style={styles.idText}
        accessibilityLabel={`Profile ID ${profileId}`}
      >
        {profileId}
      </Text>
    </View>
  );
}

// When the member was last active: a dot and the text on a tint, coloured
// by how recent it is. For "Active today" a ring grows from the dot and
// fades, every 2 s (native driver; none with Remove animations).
function LastSeenPill({ info }) {
  const tone = LAST_SEEN_TONES[info.tone] || LAST_SEEN_TONES.week;
  const reduceMotion = useReduceMotion();
  const pulses = info.today && !reduceMotion;
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!pulses) {
      pulse.setValue(0);
      return undefined;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: PULSE_TIME,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(PULSE_PAUSE),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulses, pulse]);
  return (
    <View
      style={[styles.lastSeen, { backgroundColor: tone.fill }]}
      accessible
      accessibilityLabel={`Last seen: ${info.label}`}
    >
      <View style={styles.dotBox}>
        {pulses ? (
          <Animated.View
            style={[
              styles.dot,
              styles.dotRing,
              {
                backgroundColor: tone.color,
                opacity: pulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.5, 0],
                }),
                transform: [
                  {
                    scale: pulse.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1, 2.6],
                    }),
                  },
                ],
              },
            ]}
          />
        ) : null}
        <View style={[styles.dot, { backgroundColor: tone.color }]} />
      </View>
      <Text style={[styles.lastSeenText, { color: tone.color }]}>
        {info.label}
      </Text>
    </View>
  );
}

// One fact: its icon in a tinted square, the label and the value.
function Fact({ fact }) {
  const Icon = FACT_ICONS[fact.key];
  return (
    <View
      style={styles.fact}
      accessible
      accessibilityLabel={`${fact.label}: ${fact.value}`}
    >
      <View style={[styles.factIcon, { backgroundColor: iconTone(Icon).soft }]}>
        <DuotoneIcon icon={Icon} size={17} />
      </View>
      <View style={styles.factText}>
        <Text style={styles.factLabel}>{fact.label}</Text>
        <Text style={styles.factValue} numberOfLines={2}>
          {fact.value}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
  // Slim, 24 dp tall, as on the Account profile card.
  idPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryTintBorder,
    backgroundColor: colors.primaryTint,
  },
  idText: {
    ...typography.label,
    fontFamily: typography.button.fontFamily,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 0.3,
    color: colors.primaryTintText,
  },
  // A line between the title and the facts.
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  // Slim like the profile ID pill, at the left above the facts.
  lastSeen: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
    marginBottom: spacing.xs,
  },
  dotBox: {
    width: 8,
    height: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotRing: { position: 'absolute' },
  lastSeenText: {
    ...typography.label,
    fontFamily: typography.button.fontFamily,
    fontSize: 13,
    lineHeight: 18,
  },
  facts: { gap: spacing.md },
  factRow: { flexDirection: 'row', gap: spacing.md },
  fact: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  factIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  factText: { flex: 1 },
  factLabel: { ...typography.caption, color: colors.textSecondary },
  factValue: { ...typography.label, color: colors.text },
});
