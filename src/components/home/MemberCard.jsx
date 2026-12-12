import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Bookmark,
  GraduationCap,
  MapPin,
  Send,
  User,
} from 'lucide-react-native';

import AppButton from '../AppButton';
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
import { colors, radius, spacing, typography } from '../../theme';

// One member in the Discover feed: photo with badges (match %, profile ID,
// Verified), name and age, location, education, and the Send Interest and
// Shortlist buttons. `height` makes the card fill the list (one per screen).
// Tapping the photo or the name and details calls onViewProfile.
export default function MemberCard({
  member,
  tabId,
  height,
  busy = false,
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

  return (
    <View style={[styles.card, height ? { height } : null]}>
      <Pressable
        style={styles.photo}
        onPress={onViewProfile}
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
          <User size={64} color={colors.textSecondary} />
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
          onPress={onViewProfile}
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
              <MapPin size={14} color={colors.textSecondary} />
              <Text style={styles.detailText} numberOfLines={2}>
                {location}
              </Text>
            </View>
          ) : null}
          {education ? (
            <View style={styles.detail}>
              <GraduationCap size={14} color={colors.textSecondary} />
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
        <View style={styles.actions}>
          <AppButton
            title="Send Interest"
            icon={Send}
            onPress={onInterest}
            disabled={busy}
            style={styles.action}
          />
          <AppButton
            title="Shortlist"
            icon={Bookmark}
            variant="secondary"
            onPress={onShortlist}
            disabled={busy}
            style={styles.action}
          />
        </View>
      </View>
    </View>
  );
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
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  action: { flex: 1, paddingHorizontal: spacing.sm },
});
