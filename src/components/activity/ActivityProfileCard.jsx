import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight, MapPin } from 'lucide-react-native';

import ProfileIdBadge from '../ProfileIdBadge';
import VerifiedBadge from '../VerifiedBadge';
import { memberPhotoUrl, photoBlurRadius } from '../../config/images';
import {
  isVerifiedMember,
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
import MemberPlaceholder from '../MemberPlaceholder';

// Compact member row for the Activities lists: small photo, name and age,
// Verified and profile ID tags, location and a line about the activity
// (`description`, with an optional lucide `icon`, drawn solid with
// `iconFilled`). Tapping the row calls
// onOpenProfile(profileId). `children` (status, buttons) go below the row.
export default function ActivityProfileCard({
  member,
  description,
  icon: Icon,
  iconFilled = false,
  onOpenProfile,
  children,
}) {
  const uri = memberPhotoUrl(member?.photo);
  const [failedPhoto, setFailedPhoto] = useState(null);
  const name = String(member?.full_name || '').trim() || 'Profile unavailable';
  const age = memberAge(member);
  const title = age ? `${name}, ${age}` : name;
  const location = memberLocation(member);
  const canOpen = Boolean(member?.profile_id && onOpenProfile);

  return (
    <View style={styles.card}>
      <Pressable
        style={styles.row}
        onPress={() => onOpenProfile(member.profile_id)}
        disabled={!canOpen}
        accessibilityRole="button"
        accessibilityLabel={`View profile of ${title}`}
        accessibilityState={{ disabled: !canOpen }}
      >
        <View style={styles.photo}>
          {uri && failedPhoto !== uri ? (
            <Image
              source={{ uri }}
              style={styles.photoImage}
              blurRadius={photoBlurRadius(member)}
              onError={() => setFailedPhoto(uri)}
            />
          ) : (
            <MemberPlaceholder gender={member?.gender} iconSize={32} />
          )}
        </View>
        <View style={styles.info}>
          <Text style={styles.name} numberOfLines={2}>
            {title}
          </Text>
          <View style={styles.tags}>
            {member?.profile_id ? (
              <ProfileIdBadge
                profileId={member.profile_id}
                showIcon={false}
                style={styles.tag}
              />
            ) : null}
            {isVerifiedMember(member) ? <VerifiedBadge /> : null}
          </View>
          <View style={styles.detail}>
            <MapPin size={14} color={iconColor(MapPin)} />
            <Text style={styles.detailText} numberOfLines={2}>
              {location || 'Location not specified'}
            </Text>
          </View>
          {description ? (
            <View style={styles.detail}>
              {Icon ? (
                <Icon
                  size={14}
                  color={iconColor(Icon)}
                  fill={iconFilled ? iconColor(Icon) : 'none'}
                />
              ) : null}
              <Text style={styles.detailText}>{description}</Text>
            </View>
          ) : null}
        </View>
        {canOpen ? (
          <ChevronRight size={20} color={ICON_ROLES.navigation} />
        ) : null}
      </Pressable>
      {children}
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  photo: {
    width: 80,
    height: 96,
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  photoImage: { width: '100%', height: '100%' },
  info: { flex: 1, gap: spacing.xs },
  name: { ...typography.label, color: colors.heading },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  // The white ID pill needs an edge on the white card.
  tag: { borderWidth: 1, borderColor: colors.border },
  detail: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  detailText: { ...typography.caption, color: colors.textSecondary, flex: 1 },
});
