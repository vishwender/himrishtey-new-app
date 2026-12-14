import React, { useCallback, useRef, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Camera, MapPin, Pencil, User } from 'lucide-react-native';

import { getCurrentMember } from '../../api/authApi';
import AppButton from '../../components/AppButton';
import ProfileIdBadge from '../../components/ProfileIdBadge';
import SectionTitle from '../../components/profile/SectionTitle';
import Screen from '../../components/Screen';
import VerifiedBadge from '../../components/VerifiedBadge';
import { memberPhotoUrl } from '../../config/images';
import { useAuth } from '../../context/AuthContext';
import {
  colors,
  ICON_ROLES,
  iconColor,
  radius,
  spacing,
  typography,
} from '../../theme';
import { completionPercent } from '../account/accountView';
import { isVerifiedMember, memberAge } from '../home/discoverFeed';
import { display } from './memberProfile';
import { isEditReady } from './edit/editProfileForm';
import { myProfileSections, profileLocation, summaryStats } from './myProfile';

// My Profile: the signed-in member's own profile, the old app's structure
// awaiting redesign. Photo (profile ID badge, camera button), summary
// (name, age, Verified, location, Height/Education/Profession, completion)
// and the ten sections of myProfileSections. Edit My Profile opens the
// EditProfile hub; a section's pencil opens its form once it is built
// (isEditReady) and is disabled with "Coming soon" until then, as is
// everything for photos (My Photos is not built). On focus and
// pull to refresh it reads the profile with getCurrentMember (read only: it
// never replaces the session's `user`, which is shown until then); a failed
// read keeps the last details and offers Retry.
export default function MyProfileScreen() {
  const { user } = useAuth();
  const navigation = useNavigation();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const version = useRef(0);
  const memberId = user?.id;

  const load = useCallback(async () => {
    const current = ++version.current;
    setLoading(true);
    setError('');
    try {
      const member = await getCurrentMember();
      if (current !== version.current) {
        return;
      }
      if (String(member?.id) !== String(memberId)) {
        throw new Error('');
      }
      setProfile(member);
    } catch (err) {
      if (current === version.current) {
        setError(err?.message || 'Unable to refresh your profile.');
      }
    } finally {
      if (current === version.current) {
        setLoading(false);
      }
    }
  }, [memberId]);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        version.current += 1;
      };
    }, [load]),
  );

  const member = profile || user;

  if (!member) {
    return (
      <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
        <View style={styles.empty}>
          <Text style={styles.heading}>Your profile is not available yet</Text>
          <Text style={styles.muted}>Please try again later.</Text>
        </View>
      </Screen>
    );
  }

  const age = memberAge(member);
  const location = profileLocation(member);
  const completion = completionPercent(member);
  const stats = summaryStats(member);
  const sections = myProfileSections(member, age);
  const profileId = display(member.profile_id);

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={load}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.hero}>
          <HeroPhoto photo={member.photo} />
          {isVerifiedMember(member) ? (
            <VerifiedBadge style={styles.verified} />
          ) : null}
          {profileId ? (
            <ProfileIdBadge profileId={profileId} style={styles.idBadge} />
          ) : null}
          <Pressable
            disabled
            style={styles.camera}
            accessibilityRole="button"
            accessibilityLabel="Manage photos"
            accessibilityHint="Coming soon"
            accessibilityState={{ disabled: true }}
          >
            <Camera size={20} color={ICON_ROLES.disabled} />
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.nameRow}>
            <Text style={styles.name}>
              {[display(member.full_name) || 'My Profile', age]
                .filter(Boolean)
                .join(', ')}
            </Text>
          </View>
          <View style={styles.locationRow}>
            <MapPin size={16} color={iconColor(MapPin)} />
            <Text style={styles.muted}>
              {location || 'Location not specified'}
            </Text>
          </View>
          {stats.length ? (
            <View style={styles.stats}>
              {stats.map(stat => (
                <View key={stat.label} style={styles.stat}>
                  <Text style={styles.caption}>{stat.label}</Text>
                  <Text style={styles.label} numberOfLines={2}>
                    {stat.value}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          <View style={styles.completionRow}>
            <Text style={styles.label}>Profile Completion</Text>
            <Text style={styles.percent}>{`${completion}%`}</Text>
          </View>
          <View
            style={styles.track}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Profile completion"
            accessibilityValue={{ min: 0, max: 100, now: completion }}
          >
            <View style={[styles.fillBar, { width: `${completion}%` }]} />
          </View>
        </View>

        {error ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite">
            <Text style={styles.error}>{error}</Text>
            <Text style={styles.muted}>
              Showing your last available profile details.
            </Text>
            <Pressable
              onPress={load}
              disabled={loading}
              style={styles.retry}
              accessibilityRole="button"
              accessibilityLabel="Retry loading your profile"
            >
              <Text style={styles.link}>Retry</Text>
            </Pressable>
          </View>
        ) : null}

        {sections.map(section => (
          <View key={section.key} style={styles.card}>
            <View style={styles.sectionHead}>
              <SectionTitle title={section.title} />
              <EditButton
                title={section.title}
                route={isEditReady(section.edit) ? section.edit : null}
                onPress={() => navigation.navigate(section.edit)}
              />
            </View>
            {section.description ? (
              <Text style={styles.description}>{section.description}</Text>
            ) : null}
            {section.rows.map(row => (
              <View key={row.label} style={styles.row}>
                <Text style={styles.rowLabel}>{row.label}</Text>
                <Text selectable style={styles.rowValue}>
                  {row.value}
                </Text>
              </View>
            ))}
            {!section.description && !section.rows.length ? (
              <Text style={styles.muted}>Not added yet.</Text>
            ) : null}
          </View>
        ))}
      </ScrollView>

      <View style={styles.bar}>
        <AppButton
          title="Edit My Profile"
          onPress={() => navigation.navigate('EditProfile')}
          style={styles.barButton}
        />
        <AppButton
          title="Manage Photos"
          variant="secondary"
          disabled
          onPress={() => {}}
          style={styles.barButton}
        />
      </View>
      <Text style={styles.soon}>Managing photos is coming soon.</Text>
    </Screen>
  );
}

// A section's pencil: opens its form, or is disabled ("Coming soon") while
// that form is not built yet.
function EditButton({ title, route, onPress }) {
  return (
    <Pressable
      disabled={!route}
      onPress={route ? onPress : undefined}
      style={styles.edit}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${title}`}
      accessibilityHint={route ? undefined : 'Coming soon'}
      accessibilityState={{ disabled: !route }}
    >
      <Pencil
        size={18}
        color={route ? iconColor(Pencil) : ICON_ROLES.disabled}
      />
    </Pressable>
  );
}

function HeroPhoto({ photo }) {
  const uri = memberPhotoUrl(photo);
  const [failed, setFailed] = useState(null);
  return uri && failed !== uri ? (
    <Image
      source={{ uri }}
      style={styles.heroImage}
      resizeMode="cover"
      onError={() => setFailed(uri)}
      accessibilityLabel="Your profile photo"
    />
  ) : (
    <View style={styles.heroEmpty}>
      <User size={64} color={ICON_ROLES.placeholder} />
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  empty: { flex: 1, padding: spacing.lg, justifyContent: 'center' },
  hero: {
    height: 325,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSoft,
  },
  heroImage: { width: '100%', height: '100%' },
  heroEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  verified: { position: 'absolute', left: spacing.md, top: spacing.md },
  idBadge: { position: 'absolute', left: spacing.md, bottom: spacing.md },
  camera: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  card: {
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  nameRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
  },
  name: { ...typography.title, color: colors.heading, flexShrink: 1 },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  stat: {
    flexGrow: 1,
    flexBasis: '30%',
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSoft,
  },
  completionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  percent: { ...typography.label, color: colors.primary },
  track: {
    height: 8,
    overflow: 'hidden',
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceSoft,
  },
  fillBar: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  heading: { ...typography.heading, color: colors.heading, flexShrink: 1 },
  label: { ...typography.label, color: colors.heading },
  muted: { ...typography.body, color: colors.textSecondary },
  caption: { ...typography.caption, color: colors.textSecondary },
  link: { ...typography.label, color: colors.primary },
  error: { ...typography.body, color: colors.error },
  errorBox: { marginTop: spacing.md },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  edit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  description: {
    ...typography.body,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowLabel: { ...typography.body, color: colors.textSecondary, flex: 1 },
  rowValue: { ...typography.label, color: colors.text, flex: 1.2 },
  bar: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  barButton: { flex: 1 },
  soon: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
  },
});
