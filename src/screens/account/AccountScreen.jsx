import React, { useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  BadgeCheck,
  Camera,
  Crown,
  Eye,
  Layers,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Settings,
  Trash2,
  UserRound,
  Wallet,
} from 'lucide-react-native';

import AppButton from '../../components/AppButton';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import useCurrentMember from '../../query/useCurrentMember';
import AnimatedPercent from '../../components/AnimatedPercent';
import AppHeader from '../../components/AppHeader';
import Screen from '../../components/Screen';
import CompletionBar from '../../components/CompletionBar';
import AccountRow, {
  ROW_OPEN_DELAY,
} from '../../components/account/AccountRow';
import { memberPhotoUrl } from '../../config/images';
import { useAuth } from '../../context/AuthContext';
import useCountUp from '../../hooks/useCountUp';
import {
  colors,
  iconColor,
  iconTone,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import { memberLocation } from '../home/discoverFeed';
import {
  ACCOUNT_SECTIONS,
  completionPercent,
  managerLinks,
  relationshipManager,
} from './accountView';
import MemberPlaceholder from '../../components/MemberPlaceholder';
import { tierIcon } from '../membership/tierIcon';

const ICONS = {
  edit: Pencil,
  verified: BadgeCheck,
  camera: Camera,
  lock: Lock,
  crown: Crown,
  layers: Layers,
  wallet: Wallet,
  eye: Eye,
  delete: Trash2,
  settings: Settings,
};

async function openLink(url) {
  try {
    await Linking.openURL(url);
  } catch (error) {
    Alert.alert(
      'Unable to open',
      'No app could open this. You can copy the number from this screen instead.',
    );
  }
}

// A round icon button on the manager card (call, WhatsApp chat).
function ManagerAction({ icon: Icon, label, url }) {
  const tone = iconTone(Icon);
  return (
    <Pressable
      onPress={() => openLink(url)}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        styles.managerAction,
        { backgroundColor: tone.soft },
        pressed && styles.pressed,
      ]}
    >
      <Icon size={22} color={tone.color} />
    </Pressable>
  );
}

// Account tab ("My Account"): the old app's structure awaiting redesign.
// Profile card (photo, name, profile ID, location, completion, View My
// Profile → MyProfile), relationship manager, and link sections (ACCOUNT_SECTIONS; rows
// whose screen is not built yet show "Coming soon"), with Log out. The
// profile is the shared useCurrentMember query (read only: it never replaces
// the session's `user`, which is shown until it loads), refetched each time
// the tab is shown again and on pull to refresh; a failed read keeps the
// last details and offers Retry. Each time the tab is
// shown, the completion bar fills from empty while its percentage counts up
// (useCountUp).
export default function AccountScreen() {
  const { user, signOut } = useAuth();
  const navigation = useNavigation();
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  // Bumped on every showing, so the completion animation plays again.
  const [shownCount, setShownCount] = useState(0);
  const profileQuery = useCurrentMember();
  const profile = profileQuery.data ?? null;
  const loading = profileQuery.isFetching;
  const error = profileQuery.isError
    ? profileQuery.error?.message || 'Unable to refresh your profile.'
    : '';
  const load = () => profileQuery.refetch();
  useRefetchOnFocus(load, () => setShownCount(count => count + 1));

  const refresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  const confirmLogout = () => {
    Alert.alert('Log out?', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: async () => {
          setLoggingOut(true);
          try {
            await signOut();
          } catch {
            setLoggingOut(false);
            Alert.alert('Unable to log out', 'Please try again.');
          }
        },
      },
    ]);
  };

  const member = profile || user;
  const completion = completionPercent(member);
  const { progress: completionProgress } = useCountUp(completion, shownCount);
  const location = memberLocation(member);
  const manager = relationshipManager(member?.relationship_manager);
  const managerLink = manager.name ? managerLinks(manager.phone) : null;

  return (
    <Screen
      edges={['left', 'right']}
      style={styles.screen}
      header={<AppHeader title="Account" />}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
          />
        }
      >
        <Text style={styles.muted}>Manage your matrimonial profile.</Text>

        <View style={[styles.card, styles.cardTinted]}>
          <View style={styles.profileRow}>
            <Photo photo={member?.photo} gender={member?.gender} />
            <View style={styles.fill}>
              <Text style={styles.name} numberOfLines={2}>
                {String(member?.full_name || '').trim() || 'My Profile'}
              </Text>
              {member?.profile_id ? (
                <View style={styles.idPill}>
                  <Text
                    selectable
                    style={styles.idText}
                    accessibilityLabel={`Profile ID ${member.profile_id}`}
                  >
                    {member.profile_id}
                  </Text>
                </View>
              ) : null}
              {location ? (
                <View style={styles.locationRow}>
                  <View style={styles.locationIcon}>
                    <MapPin size={16} color={iconColor(MapPin)} />
                  </View>
                  <Text
                    style={[styles.muted, styles.locationText]}
                    numberOfLines={2}
                  >
                    {location}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
          <View style={styles.completionRow}>
            <Text style={styles.label}>Profile Completion</Text>
            {/* The screen reader reads the bar's final value instead. */}
            <AnimatedPercent
              progress={completionProgress}
              style={styles.percent}
            />
          </View>
          <CompletionBar value={completion} progress={completionProgress} />
          <AppButton
            title="View My Profile"
            size="small"
            onPress={() => navigation.navigate('MyProfile')}
            style={styles.button}
          />
        </View>

        {error ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite">
            <Text style={styles.error}>{error}</Text>
            <Text style={styles.muted}>
              Showing your last available account details.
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

        <Text style={styles.sectionTitle} accessibilityRole="header">
          Relationship Manager
        </Text>
        <View style={[styles.card, styles.managerRow]}>
          <View style={styles.managerIcon}>
            <UserRound size={24} color={iconColor(UserRound)} />
          </View>
          <View style={styles.fill}>
            {manager.name ? (
              <>
                <Text style={styles.label}>{manager.name}</Text>
                <Text style={styles.caption}>Contact number</Text>
                {managerLink ? (
                  <Text
                    style={[styles.value, styles.phoneLink]}
                    onPress={() => openLink(managerLink.call)}
                    accessibilityRole="link"
                    accessibilityHint="Opens the phone dialer"
                  >
                    {manager.contact}
                  </Text>
                ) : (
                  <Text selectable style={styles.value}>
                    {manager.contact}
                  </Text>
                )}
              </>
            ) : (
              <Text style={styles.muted}>{manager.empty}</Text>
            )}
          </View>
          {managerLink ? (
            <View style={styles.managerActions}>
              <ManagerAction
                icon={Phone}
                label={`Call ${manager.name}`}
                url={managerLink.call}
              />
              <ManagerAction
                icon={MessageCircle}
                label={`Chat with ${manager.name} on WhatsApp`}
                url={managerLink.whatsapp}
              />
            </View>
          ) : null}
        </View>

        {ACCOUNT_SECTIONS.map(section => (
          <View key={section.title}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {section.title}
            </Text>
            <View style={[styles.card, styles.list]}>
              {section.rows.map((row, index) => (
                <View key={row.key} style={index ? styles.divided : null}>
                  <AccountRow
                    icon={
                      // My Membership shows the plan's tier icon, as in the
                      // header's photo menu.
                      row.key === 'membership'
                        ? tierIcon(member?.plan_name)
                        : ICONS[row.icon]
                    }
                    title={row.title}
                    subtitle={row.subtitle}
                    iconAnimation="shake"
                    pressDelay={ROW_OPEN_DELAY}
                    onPress={
                      row.route
                        ? () => navigation.navigate(row.route)
                        : undefined
                    }
                  />
                </View>
              ))}
              {section.logout ? (
                <View style={styles.divided}>
                  <AccountRow
                    icon={LogOut}
                    iconAnimation="shake"
                    pressDelay={ROW_OPEN_DELAY}
                    title="Log out"
                    danger
                    loading={loggingOut}
                    onPress={confirmLogout}
                  />
                </View>
              ) : null}
            </View>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

function Photo({ photo, gender }) {
  const uri = memberPhotoUrl(photo);
  const [failed, setFailed] = useState(null);
  return (
    <View style={styles.photo}>
      {uri && failed !== uri ? (
        <Image
          source={{ uri }}
          style={styles.photoImage}
          onError={() => setFailed(uri)}
          accessibilityLabel="Your profile photo"
        />
      ) : (
        <MemberPlaceholder gender={gender} iconSize={36} />
      )}
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  fill: { flex: 1 },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  caption: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  label: { ...typography.label, color: colors.heading },
  value: { ...typography.body, color: colors.text },
  link: { ...typography.label, color: colors.primary },
  error: { ...typography.body, color: colors.error },
  errorBox: { marginTop: spacing.md },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  card: {
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  // The profile card with its completion bar stands out with the soft
  // crimson tint (as Edit Profile's completion card).
  cardTinted: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.divider,
  },
  // The pin is centred on the first line of the text (22 dp line height).
  locationRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  locationIcon: { height: 22, justifyContent: 'center' },
  locationText: { flex: 1, marginTop: 0 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  photo: {
    width: 86,
    height: 96,
    overflow: 'hidden',
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  photoImage: { width: '100%', height: '100%' },
  name: { ...typography.heading, color: colors.text },
  // The profile ID as a pill, a deeper pink than the tinted card.
  idPill: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryTintBorder,
    backgroundColor: colors.primaryTint,
  },
  idText: { ...typography.label, color: colors.primary },
  completionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  percent: { ...typography.label, color: colors.primary },
  button: { marginTop: spacing.lg },
  sectionTitle: {
    ...typography.heading,
    color: colors.heading,
    marginTop: spacing.xl,
  },
  managerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  managerIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  phoneLink: {
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  managerActions: { flexDirection: 'row', gap: spacing.sm },
  managerAction: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  list: { paddingVertical: 0 },
  divided: { borderTopWidth: 1, borderTopColor: colors.border },
});
