import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { BadgeCheck, MapPin } from 'lucide-react-native';

import ProfileIdBadge from '../ProfileIdBadge';
import { memberPhotoUrl, photoBlurRadius } from '../../config/images';
import {
  isVerifiedMember,
  memberAge,
  memberLocation,
} from '../../screens/home/discoverFeed';
import {
  ICON_STROKE,
  colors,
  iconColor,
  iconTone,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import MemberPlaceholder from '../MemberPlaceholder';

// Member card for the Activities lists: a 112×140 photo, then the name (up
// to 2 lines) and below it the age ("30 years", its own line so a long name
// never hides it; a verified member's green tick follows it, not the name,
// which the profile ID leaves little room) with the profile ID pill in the
// top-right corner, the location and the activity (`description`, with an optional lucide `icon`, drawn solid with
// `iconFilled` and turned by `iconTurn`, e.g. '180deg') as a pill tinted in the icon's colour. Tapping the top part
// calls onOpenProfile(profileId). `children` (status, buttons; use small
// buttons) go below a divider.
export default function ActivityProfileCard({
  member,
  description,
  icon: Icon,
  iconFilled = false,
  iconTurn,
  onOpenProfile,
  children,
}) {
  const uri = memberPhotoUrl(member?.photo);
  const [failedPhoto, setFailedPhoto] = useState(null);
  const name = String(member?.full_name || '').trim() || 'Profile unavailable';
  const age = memberAge(member);
  const title = age ? `${name}, ${age}` : name;
  const verified = isVerifiedMember(member);
  const location = memberLocation(member);
  const canOpen = Boolean(member?.profile_id && onOpenProfile);
  const tone = Icon ? iconTone(Icon) : null;

  return (
    <View style={styles.card}>
      <Pressable
        style={styles.row}
        onPress={() => onOpenProfile(member.profile_id)}
        disabled={!canOpen}
        accessibilityRole="button"
        accessibilityLabel={`View profile of ${title}${
          verified ? '. Verified profile' : ''
        }`}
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
            <MemberPlaceholder
              gender={member?.gender}
              iconSize={40}
              resizeMode="cover"
            />
          )}
        </View>
        <View style={styles.info}>
          <View style={styles.top}>
            {/* The age has its own line, so a long name cut at 2 lines
            never hides it. */}
            <View style={styles.nameBlock}>
              <Text style={styles.name} numberOfLines={2}>
                {name}
              </Text>
              <View style={styles.ageRow}>
                {age ? <Text style={styles.age}>{`${age} years`}</Text> : null}
                {verified ? (
                  <View testID="verified-tick">
                    <BadgeCheck
                      size={20}
                      color={colors.white}
                      fill={iconColor(BadgeCheck)}
                    />
                  </View>
                ) : null}
              </View>
            </View>
            {member?.profile_id ? (
              <ProfileIdBadge
                profileId={member.profile_id}
                showIcon={false}
                tinted
              />
            ) : null}
          </View>
          <View style={styles.detail}>
            <MapPin
              size={16}
              color={iconColor(MapPin)}
              strokeWidth={ICON_STROKE.small}
            />
            <Text style={styles.detailText} numberOfLines={2}>
              {location || 'Location not specified'}
            </Text>
          </View>
          {description ? (
            <View
              style={[styles.activity, tone && { backgroundColor: tone.soft }]}
            >
              {Icon ? (
                <View
                  style={
                    iconTurn ? { transform: [{ rotate: iconTurn }] } : undefined
                  }
                >
                  <Icon
                    size={14}
                    strokeWidth={ICON_STROKE.small}
                    color={tone.color}
                    fill={iconFilled ? tone.color : 'none'}
                  />
                </View>
              ) : null}
              <Text style={styles.activityText} numberOfLines={2}>
                {description}
              </Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      {children ? (
        <View style={styles.footer}>
          <View style={styles.divider} />
          {children}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
    marginBottom: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg },
  photo: {
    width: 112,
    height: 140,
    borderRadius: radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  photoImage: { width: '100%', height: '100%' },
  info: { flex: 1, gap: spacing.sm },
  // Name on the left, the profile ID pill in the top-right corner.
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  nameBlock: { flex: 1 },
  name: { ...typography.heading, color: colors.heading },
  ageRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  age: {
    ...typography.label,
    fontFamily: typography.body.fontFamily,
    color: colors.textSecondary,
  },
  detail: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  detailText: {
    ...typography.label,
    fontFamily: typography.body.fontFamily,
    color: colors.textSecondary,
    flex: 1,
  },
  activity: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSoft,
  },
  activityText: {
    ...typography.caption,
    fontFamily: typography.label.fontFamily,
    color: colors.text,
    flexShrink: 1,
  },
  footer: { gap: spacing.md },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
});
