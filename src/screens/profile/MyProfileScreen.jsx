import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, Images, Pencil, UserPen } from 'lucide-react-native';

import AppButton from '../../components/AppButton';
import { ROW_OPEN_DELAY } from '../../components/account/AccountRow';
import useTapAnimation from '../../components/tapMotion';
import useReduceMotion from '../../hooks/useReduceMotion';
import Screen from '../../components/Screen';
import PlainBackButton from '../../components/profile/PlainBackButton';
import ProfileHero from '../../components/profile/ProfileHero';
import ProfileScroll from '../../components/profile/ProfileScroll';
import ProfileHighlights from '../../components/profile/ProfileHighlights';
import ProfileSectionCard, {
  cardStyle,
  isPlainSection,
} from '../../components/profile/ProfileSectionCard';
import RoundButton from '../../components/profile/RoundButton';
import ScrollReveal from '../../components/profile/ScrollReveal';
import { useAuth } from '../../context/AuthContext';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import useCurrentMember from '../../query/useCurrentMember';
import {
  colors,
  ICON_ROLES,
  iconColor,
  spacing,
  typography,
} from '../../theme';
import { memberAge } from '../home/discoverFeed';
import { display, glanceFacts } from './memberProfile';
import { isEditReady } from './edit/editProfileForm';
import { myProfileSections, profileLocation } from './myProfile';

// My Profile: the signed-in member's own profile, laid out like the member
// profile (shared ProfileScroll, ProfileHero, ProfileHighlights,
// ProfileSectionCard), with no header: the photo fills the screen above the
// bottom bar, with the back button, badges, name, age and location over it
// and a camera button (My Photos); Profile Highlights (its start shows
// below the photo); and the ten sections of myProfileSections, each with
// its pencil (an empty one says "Not added yet."). The photo is never
// blurred here. Edit Profile opens the
// EditProfile hub; a section's pencil opens its form once it is built
// (isEditReady) and is disabled with "Coming soon" until then. The camera
// button and Manage Photos open My Photos. Each time it is
// shown again and on pull to refresh it rereads the shared profile
// (useCurrentMember, read only: it
// never replaces the session's `user`, which is shown until then); a failed
// read keeps the last details and offers Retry.
export default function MyProfileScreen() {
  const { user } = useAuth();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  // The shared profile query: refetched each time the screen is shown
  // again; a form's save puts its result there (useStoreMember).
  const profileQuery = useCurrentMember();
  const profile = profileQuery.data ?? null;
  const loading = profileQuery.isFetching;
  const error = profileQuery.isError
    ? profileQuery.error?.message || 'Unable to refresh your profile.'
    : '';
  const load = () => profileQuery.refetch();
  useRefetchOnFocus(load);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  const member = profile || user;

  if (!member) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']} style={styles.screen}>
        <PlainBackButton onPress={() => navigation.goBack()} />
        <View style={styles.empty}>
          <Text style={styles.heading}>Your profile is not available yet</Text>
          <Text style={styles.muted}>Please try again later.</Text>
        </View>
      </Screen>
    );
  }

  const age = memberAge(member);
  const location = profileLocation(member);
  const sections = myProfileSections(member, age);

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ProfileScroll
        onBack={() => navigation.goBack()}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
            progressViewOffset={insets.top}
          />
        }
        renderHero={height => (
          <ProfileHero
            member={member}
            age={age}
            location={location}
            photoLabel="Your profile photo"
            fallbackName="My Profile"
            height={height}
            onBack={() => navigation.goBack()}
          >
            <RoundButton
              label="Manage photos"
              icon={Camera}
              onPress={() => navigation.navigate('MyPhotos')}
            />
          </ProfileHero>
        )}
      >
        <View style={styles.body}>
          {/* Each card rises into view as the page scrolls to it. */}
          <ScrollReveal>
            <ProfileHighlights
              facts={glanceFacts(member)}
              profileId={display(member.profile_id)}
              style={styles.card}
            />
          </ScrollReveal>

          {error ? (
            <View accessibilityLiveRegion="polite">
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

          {sections.map((section, index) => (
            <ScrollReveal key={section.key}>
              <ProfileSectionCard
                title={section.title}
                plain={isPlainSection(section)}
                divided={isPlainSection(sections[index - 1])}
                description={display(section.description)}
                rows={section.rows}
                emptyText="Not added yet."
                selectable
                action={
                  <EditButton
                    title={section.title}
                    route={isEditReady(section.edit) ? section.edit : null}
                    onPress={() => navigation.navigate(section.edit)}
                  />
                }
              />
            </ScrollReveal>
          ))}
        </View>
      </ProfileScroll>

      {/* Compact pill buttons with icons, clear of the screen's bottom edge. */}
      <View style={styles.bar}>
        <AppButton
          title="Edit Profile"
          icon={UserPen}
          iconAnimation="shake"
          pressDelay={ROW_OPEN_DELAY}
          size="small"
          onPress={() => navigation.navigate('EditProfile')}
          style={styles.barButton}
        />
        <AppButton
          title="Manage Photos"
          icon={Images}
          iconAnimation="shake"
          pressDelay={ROW_OPEN_DELAY}
          variant="secondary"
          size="small"
          onPress={() => navigation.navigate('MyPhotos')}
          style={styles.barButton}
        />
      </View>
    </Screen>
  );
}

// A section's pencil: opens its form, or is disabled ("Coming soon") while
// that form is not built yet. A tap shakes the pencil and opens the form
// ROW_OPEN_DELAY later (at once with Remove animations; taps meanwhile are
// ignored), as the Account rows do.
function EditButton({ title, route, onPress }) {
  const tap = useTapAnimation('shake');
  const reduceMotion = useReduceMotion();
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const press = () => {
    tap.play();
    if (reduceMotion) {
      onPress();
      return;
    }
    if (timer.current) {
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      onPress();
    }, ROW_OPEN_DELAY);
  };
  return (
    <Pressable
      disabled={!route}
      onPress={route ? press : undefined}
      style={styles.edit}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${title}`}
      accessibilityHint={route ? undefined : 'Coming soon'}
      accessibilityState={{ disabled: !route }}
    >
      <Animated.View style={tap.style}>
        <Pencil
          size={18}
          color={route ? iconColor(Pencil) : ICON_ROLES.disabled}
        />
      </Animated.View>
    </Pressable>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  empty: { flex: 1, padding: spacing.lg, justifyContent: 'center' },
  body: { padding: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  card: cardStyle,
  heading: { ...typography.heading, color: colors.heading, flexShrink: 1 },
  muted: { ...typography.body, color: colors.textSecondary },
  link: { ...typography.label, color: colors.primary },
  error: { ...typography.body, color: colors.error },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  edit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm + 2,
    // More room below than above: on phones with no bottom inset the bar
    // would otherwise sit against the screen's edge.
    paddingBottom: spacing.md + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  // Tighter sides than a regular button, so both labels fit on one line.
  barButton: { flex: 1, paddingHorizontal: spacing.md },
});
