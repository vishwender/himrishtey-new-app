import React, { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, BadgeCheck, MapPin } from 'lucide-react-native';

import { memberPhotoUrl } from '../../config/images';
import { isVerifiedMember } from '../../screens/home/discoverFeed';
import { display } from '../../screens/profile/memberProfile';
import {
  ICON_STROKE,
  colors,
  ICON_ROLES,
  iconColor,
  radius,
  spacing,
  typography,
} from '../../theme';
import MemberPlaceholder from '../MemberPlaceholder';
import PhotoShade, { photoTextShadow } from '../PhotoShade';
import PhotoViewer from './PhotoViewer';
import RoundButton from './RoundButton';

// How far the top shade reaches below the status bar.
const TOP_SHADE = 96;

// The top of a profile (the member profile and My Profile): the photo
// across the full width (or MemberPlaceholder), `height` tall (the screens
// pass their scroll area's height, so the photo fills the screen; drawn
// behind the status bar, with a light shade along its top), the back button
// (`onBack`) at the top left, and the name, age (with a verified icon for a
// verified member: a green badge with a white check) and location in white
// over the photo's lower part on PhotoShade. The profile ID and the
// Verified pill are in ProfileHighlights. `children` are the round buttons in a
// column on the right (RoundButton); `glass` makes the back button
// see-through, as the member profile's are. `blurRadius` blurs another member's
// photo (photoBlurRadius); the member's own photo stays clear. Tapping a
// clear photo that loaded opens it whole in PhotoViewer; a blurred photo,
// a failed one and the placeholder do not open.
export default function ProfileHero({
  member,
  age,
  location,
  blurRadius,
  photoLabel = 'Member profile photo',
  fallbackName = 'Member',
  height,
  onBack,
  glass = false,
  children,
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const photo = memberPhotoUrl(member?.photo);
  const [failedPhoto, setFailedPhoto] = useState(null);
  const [viewing, setViewing] = useState(false);
  const showPhoto = Boolean(photo) && failedPhoto !== photo;
  // Only a clear photo opens full screen: a blurred one is the member's
  // privacy choice.
  const canView = showPhoto && !blurRadius;
  return (
    <View
      style={[styles.hero, { height: height || Math.min(width * 1.2, 560) }]}
    >
      {showPhoto ? (
        <Pressable
          style={styles.heroImage}
          onPress={canView ? () => setViewing(true) : undefined}
          disabled={!canView}
          accessible={canView}
          accessibilityRole={canView ? 'imagebutton' : undefined}
          accessibilityLabel={canView ? 'View full photo' : undefined}
        >
          <Image
            source={{ uri: photo }}
            style={styles.heroImage}
            resizeMode="cover"
            blurRadius={blurRadius}
            onError={() => {
              setFailedPhoto(photo);
              setViewing(false);
            }}
            accessibilityLabel={photoLabel}
          />
        </Pressable>
      ) : (
        <MemberPlaceholder
          gender={member?.gender}
          iconSize={96}
          resizeMode="cover"
        />
      )}
      {/* Name and location over the photo's lower part, on a shade. */}
      <PhotoShade height="55%" />
      <PhotoShade position="top" height={insets.top + TOP_SHADE} />
      <View
        style={[styles.badges, { paddingTop: insets.top + spacing.sm }]}
        pointerEvents="box-none"
      >
        <View style={styles.topLeft} pointerEvents="box-none">
          {onBack ? (
            <RoundButton
              glass={glass}
              label="Go back"
              icon={ArrowLeft}
              color={ICON_ROLES.chrome}
              onPress={onBack}
            />
          ) : null}
        </View>
      </View>
      <View style={styles.heroInfo}>
        <View style={styles.heroText}>
          <View style={styles.nameRow}>
            <Text style={styles.name} accessibilityRole="header">
              {display(member?.full_name) || fallbackName}
              {age ? `, ${age}` : ''}
            </Text>
            {isVerifiedMember(member) ? (
              <View accessible accessibilityLabel="Verified profile">
                <BadgeCheck
                  size={28}
                  color={colors.onPhoto}
                  fill={iconColor(BadgeCheck)}
                />
              </View>
            ) : null}
          </View>
          <View style={styles.inline}>
            <View style={styles.detailIcon}>
              <MapPin
                size={13}
                color={iconColor(MapPin)}
                strokeWidth={ICON_STROKE.small}
              />
            </View>
            <Text style={styles.heroLocation}>
              {location || 'Location not specified'}
            </Text>
          </View>
        </View>
        {children ? <View style={styles.heroActions}>{children}</View> : null}
      </View>
      {canView ? (
        <PhotoViewer
          uri={photo}
          visible={viewing}
          onClose={() => setViewing(false)}
          label={photoLabel}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
    overflow: 'hidden',
  },
  heroImage: { ...StyleSheet.absoluteFill },
  badges: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
  },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heroInfo: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.md,
    padding: spacing.lg,
  },
  heroText: { flex: 1, gap: spacing.sm },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: {
    ...typography.title,
    color: colors.onPhoto,
    flexShrink: 1,
    ...photoTextShadow,
  },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  detailIcon: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  heroLocation: {
    ...typography.body,
    color: colors.onPhotoMuted,
    flex: 1,
    ...photoTextShadow,
  },
  heroActions: { gap: spacing.sm },
});
