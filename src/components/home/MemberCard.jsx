import React, { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { GraduationCap, MapPin, User } from 'lucide-react-native';

import MatchBadge from '../MatchBadge';
import ProfileIdBadge from '../ProfileIdBadge';
import VerifiedBadge from '../VerifiedBadge';
import { memberPhotoUrl } from '../../config/images';
import {
  isVerifiedMember,
  matchPercent,
  memberAge,
  memberLocation,
} from '../../screens/home/discoverFeed';
import {
  colors,
  ICON_ROLES,
  iconColor,
  radius,
  spacing,
  typography,
} from '../../theme';
import MemberActionButtons from './MemberActionButtons';
import { memberActionState } from './memberActions';

// One member in the Discover feed: photo with badges (match %, profile ID,
// Verified), name and age, location, education, and the Send Interest and
// Shortlist buttons (MemberActionButtons; `state` from memberActionState,
// by default the member's own fields). `height` makes the card fill the
// list (one per screen).
// Tapping the photo or the name and details calls onViewProfile; a drag
// that starts there (e.g. a sideways swipe) does not (useTapOnly).
export default function MemberCard({
  member,
  tabId,
  height,
  busy = false,
  state,
  onViewProfile,
  onInterest,
  onShortlist,
}) {
  const uri = memberPhotoUrl(member?.photo);
  const [failedPhoto, setFailedPhoto] = useState(null);
  const name = member?.full_name || member?.name || 'Member';
  const age = memberAge(member);
  const location = memberLocation(member);
  const education = member?.education ? String(member.education).trim() : '';
  const match = matchPercent(member, tabId);
  const verified = isVerifiedMember(member);
  const tap = useTapOnly(onViewProfile);

  return (
    <View style={[styles.card, height ? { height } : null]}>
      <Pressable
        style={styles.photo}
        onPressIn={tap.onPressIn}
        onPress={tap.onPress}
        accessible={false}
      >
        {uri && failedPhoto !== uri ? (
          <Image
            source={{ uri }}
            style={styles.photoImage}
            resizeMode="cover"
            onError={() => setFailedPhoto(uri)}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <User size={64} color={ICON_ROLES.placeholder} />
        )}
        <View style={styles.badges} pointerEvents="none">
          {match !== null ? <MatchBadge percent={match} /> : <View />}
          <View style={styles.badgeColumn}>
            {member?.profile_id ? (
              <ProfileIdBadge profileId={member.profile_id} />
            ) : null}
            {verified ? <VerifiedBadge /> : null}
          </View>
        </View>
      </Pressable>

      <View style={styles.info}>
        <Pressable
          onPressIn={tap.onPressIn}
          onPress={tap.onPress}
          style={styles.details}
          accessibilityRole="button"
          accessibilityLabel={`View profile of ${name}`}
        >
          <Text style={styles.name} numberOfLines={2}>
            {name}
            {age ? `, ${age}` : ''}
          </Text>
          {location ? (
            <View style={styles.detail}>
              <MapPin size={14} color={iconColor(MapPin)} />
              <Text style={styles.detailText} numberOfLines={2}>
                {location}
              </Text>
            </View>
          ) : null}
          {education ? (
            <View style={styles.detail}>
              <GraduationCap size={14} color={iconColor(GraduationCap)} />
              <Text
                style={styles.detailText}
                numberOfLines={2}
                accessibilityLabel={`Education: ${education}`}
              >
                {education}
              </Text>
            </View>
          ) : null}
        </Pressable>
        <MemberActionButtons
          state={state || memberActionState(member)}
          busy={busy}
          onInterest={onInterest}
          onShortlist={onShortlist}
          style={styles.actions}
        />
      </View>
    </View>
  );
}

// How far (dp) a finger may move between touching and lifting and still
// count as a tap.
export const TAP_SLOP = 10;

// Calls onTap only for a tap: Pressable fires onPress on release even after
// a drag (nothing on the card claims sideways movement), so a swipe across
// the card would open the profile. Without positions (e.g. a screen
// reader's activation) it counts as a tap.
export function useTapOnly(onTap) {
  const start = useRef(null);
  return {
    onPressIn: event => {
      const { pageX, pageY } = event?.nativeEvent || {};
      start.current =
        Number.isFinite(pageX) && Number.isFinite(pageY)
          ? { x: pageX, y: pageY }
          : null;
    },
    onPress: event => {
      const from = start.current;
      start.current = null;
      const { pageX, pageY } = event?.nativeEvent || {};
      if (
        from &&
        Number.isFinite(pageX) &&
        Number.isFinite(pageY) &&
        Math.hypot(pageX - from.x, pageY - from.y) > TAP_SLOP
      ) {
        return;
      }
      onTap?.();
    },
  };
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.lg,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  photo: {
    flex: 1,
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  photoImage: { ...StyleSheet.absoluteFill },
  badges: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: spacing.md,
  },
  badgeColumn: { alignItems: 'flex-end', gap: spacing.xs },
  info: { padding: spacing.lg, gap: spacing.xs },
  details: { gap: spacing.xs },
  name: { ...typography.heading, color: colors.heading },
  detail: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  detailText: { ...typography.body, color: colors.textSecondary, flex: 1 },
  actions: { marginTop: spacing.sm },
});
