import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { ChevronRight, Crown } from 'lucide-react-native';

import { getCurrentMember } from '../../api/authApi';
import { getRecentPurchases } from '../../api/membershipApi';
import AppButton from '../../components/AppButton';
import Screen from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import { colors, iconColor, radius, spacing, typography } from '../../theme';
import {
  currentMembership,
  membershipName,
  purchaseLine,
} from './membershipFeed';

// "Your Membership" (signed-in stack; opened from the header's photo menu
// and the membership-expiry reminder): the current plan from the profile
// and the last verified purchases, plus View Membership Plans. On every
// focus and pull to refresh it reads the profile with getCurrentMember (read
// only: it never replaces the session's `user`, which is shown until the
// first read) and memberships/purchases, each on its own: a failed one
// shows its own message and Retry and keeps what it loaded last.
export default function MembershipScreen() {
  const { user } = useAuth();
  const navigation = useNavigation();
  const [profile, setProfile] = useState(null);
  const [purchases, setPurchases] = useState(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const version = useRef(0);
  const memberId = user?.id;

  const load = useCallback(async () => {
    const current = ++version.current;
    setLoading(true);
    const [profileResult, purchasesResult] = await Promise.allSettled([
      getCurrentMember(),
      getRecentPurchases(),
    ]);
    if (current !== version.current) {
      return;
    }
    const member =
      profileResult.status === 'fulfilled' &&
      String(profileResult.value?.id) === String(memberId)
        ? profileResult.value
        : null;
    if (member) {
      setProfile(member);
    }
    if (purchasesResult.status === 'fulfilled') {
      setPurchases(purchasesResult.value);
    }
    setErrors({
      ...(member ? {} : { profile: 'Unable to refresh membership details.' }),
      ...(purchasesResult.status === 'fulfilled'
        ? {}
        : { purchases: 'Unable to load recent verified purchases.' }),
    });
    setLoading(false);
  }, [memberId]);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        version.current += 1;
      };
    }, [load]),
  );

  const details = currentMembership(profile || user);

  const retry = (key, label) =>
    errors[key] ? (
      <View style={styles.errorBox} accessibilityLiveRegion="polite">
        <Text style={styles.error}>{errors[key]}</Text>
        {key === 'profile' ? (
          <Text style={styles.muted}>
            Showing your last available account details.
          </Text>
        ) : null}
        <Pressable
          onPress={load}
          disabled={loading}
          style={styles.retry}
          accessibilityRole="button"
          accessibilityLabel={label}
        >
          <Text style={styles.link}>Retry</Text>
        </Pressable>
      </View>
    ) : null;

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
        <Text style={styles.title} accessibilityRole="header">
          Your Membership
        </Text>
        <Text style={styles.muted}>
          Your current plan and membership dates.
        </Text>
        {retry('profile', 'Retry membership details')}

        <View style={styles.card}>
          <View style={styles.heading}>
            <Crown size={26} color={iconColor(Crown)} />
            <Text style={styles.planName}>
              {details.hasPlan
                ? details.name
                : details.hasPlan === false
                ? 'No membership plan'
                : 'Membership details unavailable'}
            </Text>
          </View>
          {details.hasPlan ? (
            <>
              <Detail label="Status" value={details.status} />
              <Detail label="Activation date" value={details.activation} />
              <Detail label="Expiry date" value={details.expiry} />
              <Detail label="Days remaining" value={details.remaining} />
              <Text style={styles.caption}>Dates use India Standard Time.</Text>
            </>
          ) : (
            <Text style={styles.muted}>
              {details.hasPlan === false
                ? 'No plan is assigned to your account. Explore membership plans to choose one.'
                : 'Refresh to check your current membership details.'}
            </Text>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Recent verified purchases</Text>
          {retry('purchases', 'Retry purchases')}
          {purchases === null && loading ? (
            <ActivityIndicator
              color={colors.primary}
              accessibilityLabel="Loading purchases"
            />
          ) : null}
          {purchases && !purchases.length ? (
            <Text style={styles.muted}>No verified purchases yet.</Text>
          ) : null}
          {(purchases || []).map((purchase, index) => (
            <View key={String(purchase?.id ?? index)} style={styles.row}>
              <Text style={styles.value}>
                {membershipName(purchase?.plan_name) || 'Membership plan'}
              </Text>
              <Text style={styles.muted}>{purchaseLine(purchase)}</Text>
            </View>
          ))}
        </View>

        <AppButton
          title="View Membership Plans"
          icon={ChevronRight}
          onPress={() => navigation.navigate('MembershipPlans')}
          style={styles.button}
        />
      </ScrollView>
    </Screen>
  );
}

function Detail({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  title: { ...typography.title, color: colors.heading },
  sectionTitle: {
    ...typography.heading,
    color: colors.heading,
    marginBottom: spacing.sm,
  },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  caption: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  label: { ...typography.label, color: colors.textSecondary },
  value: { ...typography.button, color: colors.text },
  link: { ...typography.label, color: colors.primary },
  error: { ...typography.body, color: colors.error },
  errorBox: { marginTop: spacing.md },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  card: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  planName: { ...typography.title, color: colors.heading, flex: 1 },
  row: {
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  button: { marginTop: spacing.xl },
});
