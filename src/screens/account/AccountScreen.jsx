import React, { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import {
  BadgeCheck,
  Camera,
  Crown,
  Eye,
  Info,
  Lock,
  LogOut,
  Mail,
  Pencil,
  Trash2,
  User,
  UserRound,
  Wallet,
} from 'lucide-react-native';

import { getCurrentMember } from '../../api/authApi';
import AppButton from '../../components/AppButton';
import AppHeader from '../../components/AppHeader';
import Screen from '../../components/Screen';
import AccountRow from '../../components/account/AccountRow';
import { memberPhotoUrl } from '../../config/images';
import { useAuth } from '../../context/AuthContext';
import { brand, colors, radius, spacing, typography } from '../../theme';
import { memberLocation } from '../home/discoverFeed';
import {
  ACCOUNT_SECTIONS,
  completionPercent,
  relationshipManager,
} from './accountView';

const ICONS = {
  edit: Pencil,
  verified: BadgeCheck,
  camera: Camera,
  lock: Lock,
  crown: Crown,
  wallet: Wallet,
  eye: Eye,
  delete: Trash2,
  info: Info,
  mail: Mail,
};

// Account tab ("My Account"): the old app's structure awaiting redesign.
// Profile card (photo, name, profile ID, location, completion, View My
// Profile → MyProfile), relationship manager, and link sections (ACCOUNT_SECTIONS; rows
// whose screen is not built yet show "Coming soon"), with Log out. On focus
// and pull to refresh it reads the profile with getCurrentMember (read only:
// it never replaces the session's `user`, which is shown until then); a
// failed read keeps the last details and offers Retry.
export default function AccountScreen() {
  const { user, signOut } = useAuth();
  const navigation = useNavigation();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);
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

  const confirmLogout = () => {
    Alert.alert('Log out', 'Are you sure you want to log out?', [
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
  const location = memberLocation(member);
  const manager = relationshipManager(member?.relationship_manager);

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
            refreshing={loading}
            onRefresh={load}
            colors={[colors.primary]}
          />
        }
      >
        <Text style={styles.title}>My Account</Text>
        <Text style={styles.muted}>Manage your matrimonial profile</Text>

        <View style={styles.card}>
          <View style={styles.profileRow}>
            <Photo photo={member?.photo} />
            <View style={styles.fill}>
              <Text style={styles.name} numberOfLines={2}>
                {member?.full_name || 'My Profile'}
              </Text>
              {member?.profile_id ? (
                <Text style={styles.profileId}>{member.profile_id}</Text>
              ) : null}
              {location ? (
                <Text style={styles.muted} numberOfLines={2}>
                  {location}
                </Text>
              ) : null}
            </View>
          </View>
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
          <AppButton
            title="View My Profile"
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
            <UserRound size={24} color={colors.primary} />
          </View>
          <View style={styles.fill}>
            {manager.name ? (
              <>
                <Text style={styles.label}>{manager.name}</Text>
                <Text style={styles.caption}>Contact number</Text>
                <Text selectable style={styles.value}>
                  {manager.contact}
                </Text>
              </>
            ) : (
              <Text style={styles.muted}>{manager.empty}</Text>
            )}
          </View>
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
                    icon={ICONS[row.icon]}
                    title={row.title}
                    subtitle={row.subtitle}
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

        <Text style={styles.footer}>{brand.name}</Text>
      </ScrollView>
    </Screen>
  );
}

function Photo({ photo }) {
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
        <User size={36} color={colors.textSecondary} />
      )}
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  fill: { flex: 1 },
  title: { ...typography.title, color: colors.heading },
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
  },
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
  profileId: {
    ...typography.label,
    color: colors.primary,
    marginTop: spacing.xs,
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
  list: { paddingVertical: 0 },
  divided: { borderTopWidth: 1, borderTopColor: colors.border },
  footer: {
    ...typography.caption,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xl,
  },
});
