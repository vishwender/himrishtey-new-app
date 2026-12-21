import React, { useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { GraduationCap, MapPin } from 'lucide-react-native';

import MatchBadge from '../MatchBadge';
import ProfileIdBadge from '../ProfileIdBadge';
import VerifiedBadge from '../VerifiedBadge';
import { memberPhotoUrl, photoBlurRadius } from '../../config/images';
import {
  isVerifiedMember,
  matchPercent,
  memberAge,
  memberLocation,
} from '../../screens/home/discoverFeed';
import {
  colors,
  iconColor,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import MemberActionButtons from './MemberActionButtons';
import { memberActionState } from './memberActions';
import MemberPlaceholder from '../MemberPlaceholder';
import PhotoShade, { photoTextShadow } from '../PhotoShade';

// One member in the Discover feed and Search results: a full-card photo
// with badges (match % and Verified on the left, profile ID on the right),
// name and age, location, education, and the Send Interest and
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
  const name =
    String(member?.full_name || member?.name || '').trim() || 'Member';
  const age = memberAge(member);
  const location = memberLocation(member);
  const education = member?.education ? String(member.education).trim() : '';
  const match = matchPercent(member, tabId);
  const verified = isVerifiedMember(member);
  const tap = useTapOnly(onViewProfile);

  return (
    <View style={[styles.card, height ? { height } : styles.cardRatio]}>
      <Pressable
        style={styles.photo}
        onPressIn={tap.onPressIn}
        onPress={tap.onPress}
        accessible={false}
      >
        {uri && failedPhoto !== uri ? (
          <Image
            source={{ uri }}
            style={styles.fill}
            resizeMode="cover"
            blurRadius={photoBlurRadius(member)}
            onError={() => setFailedPhoto(uri)}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <MemberPlaceholder
            gender={member?.gender}
            iconSize={64}
            resizeMode="cover"
          />
        )}
      </Pressable>

      {/* Darkens the lower part of any photo so the white text reads. */}
      <PhotoShade />

      <View style={styles.badges} pointerEvents="none">
        <View style={styles.badgeColumn}>
          {match !== null ? <MatchBadge percent={match} /> : null}
          {verified ? <VerifiedBadge /> : null}
        </View>
        {member?.profile_id ? (
          <ProfileIdBadge
            profileId={member.profile_id}
            showIcon={false}
            tinted
          />
        ) : null}
      </View>

      <View style={styles.info} pointerEvents="box-none">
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
              <View style={styles.detailIcon}>
                <MapPin size={13} color={iconColor(MapPin)} />
              </View>
              <Text style={styles.detailText} numberOfLines={2}>
                {location}
              </Text>
            </View>
          ) : null}
          {education ? (
            <View style={styles.detail}>
              <View style={styles.detailIcon}>
                {/* Same colour as the location pin, so the two details match. */}
                <GraduationCap size={13} color={iconColor(MapPin)} />
              </View>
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
          onPhoto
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

// The photo fills the card; the details and buttons sit over its lower
// part, on PhotoShade's dark gradient with a text shadow, so they
// read on light and busy photos alike. The badges are white pills (the
// profile ID the app's pink pill, ProfileIdBadge's `tinted`) and the
// detail icons sit in white circles, keeping their own colours.
const textShadow = photoTextShadow;

const styles = StyleSheet.create({
  card: {
    marginBottom: spacing.lg,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surfaceSoft,
    // On Android overflow: 'hidden' does not clip the card's own shadow (on
    // iOS it would: wrap the card if iOS is ever built).
    ...shadows.card,
  },
  // Without a height (Search results): a portrait card. The width is set,
  // as with aspectRatio alone Yoga made the card 12 dp narrower than the
  // list, leaving it off centre.
  cardRatio: { width: '100%', aspectRatio: 3 / 4 },
  photo: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  fill: { ...StyleSheet.absoluteFill },
  badges: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: spacing.md,
  },
  badgeColumn: { alignItems: 'flex-start', gap: spacing.xs },
  info: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  details: { gap: spacing.sm },
  name: {
    ...typography.heading,
    fontSize: 24,
    lineHeight: 30,
    color: colors.onPhoto,
    ...textShadow,
  },
  detail: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  detailIcon: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  detailText: {
    ...typography.body,
    color: colors.onPhotoMuted,
    flex: 1,
    ...textShadow,
  },
  actions: { marginTop: spacing.md },
});
