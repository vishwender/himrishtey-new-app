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
import {
  brand,
  colors,
  ICON_TONES,
  iconColor,
  iconTone,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import { currentMembership, purchaseView } from './membershipFeed';
import { tierIcon } from './tierIcon';

// "Your Membership" (signed-in stack; opened from the header's photo menu
// and the membership-expiry reminder): one card with the current plan from
// the profile (its tier icon, status pill, a note when 7 days or fewer are
// left, dates and days remaining) and
// the last verified purchases, then View Membership Plans. On every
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
  // The plan's tier icon, as on Membership Plans; the crown without a plan.
  const PlanIcon = details.hasPlan ? tierIcon(details.name) : Crown;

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
            <View
              style={[
                styles.planIcon,
                { backgroundColor: iconTone(PlanIcon).soft },
              ]}
            >
              <PlanIcon size={22} color={iconColor(PlanIcon)} />
            </View>
            <View style={styles.fill}>
              <Text style={styles.planName}>
                {details.hasPlan
                  ? details.name
                  : details.hasPlan === false
                  ? 'No membership plan'
                  : 'Membership details unavailable'}
              </Text>
            </View>
            {details.hasPlan ? <StatusPill status={details.status} /> : null}
          </View>

          {details.notice ? (
            <View style={styles.notice} accessibilityLiveRegion="polite">
              <Text style={styles.noticeText}>{details.notice}</Text>
            </View>
          ) : null}

          {details.hasPlan ? (
            <View style={styles.dates}>
              <Detail label="Activated" value={details.activation} />
              <Detail label="Expires" value={details.expiry} />
              <Detail label="Days remaining" value={details.remaining} />
            </View>
          ) : (
            <Text style={styles.muted}>
              {details.hasPlan === false
                ? 'No plan is assigned to your account. Explore membership plans to choose one.'
                : 'Refresh to check your current membership details.'}
            </Text>
          )}

          <View style={styles.divider} />
          <Text style={styles.sectionTitle}>Recent verified purchases</Text>
          {retry('purchases', 'Retry purchases')}
          {purchases === null && loading ? (
            <ActivityIndicator
              color={colors.primary}
              style={styles.loader}
              accessibilityLabel="Loading purchases"
            />
          ) : null}
          {purchases && !purchases.length ? (
            <Text style={styles.muted}>No verified purchases yet.</Text>
          ) : null}
          {(purchases || []).map((purchase, index) => {
            const view = purchaseView(purchase);
            return (
              <View key={String(purchase?.id ?? index)} style={styles.purchase}>
                <View style={styles.purchaseTop}>
                  <Text style={styles.value}>{view.name}</Text>
                  <Text style={styles.amount}>{view.amount}</Text>
                </View>
                <Text style={styles.caption}>
                  {`Activated ${view.activated}`}
                </Text>
              </View>
            );
          })}

          {details.hasPlan ? (
            <Text style={styles.footnote}>Dates use India Standard Time.</Text>
          ) : null}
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
    <View style={styles.fill}>
      <Text style={styles.caption}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

// ACTIVE in green or INACTIVE in red, as in the header's photo menu; grey
// text when the profile lacks the dates.
function StatusPill({ status }) {
  const tone = STATUS_TONES[status];
  if (!tone) {
    return <Text style={styles.caption}>{status}</Text>;
  }
  return (
    <View
      style={[styles.pill, { backgroundColor: tone.background }]}
      accessibilityLabel={`Membership ${status.toLowerCase()}`}
    >
      <Text style={[styles.pillText, { color: tone.color }]}>
        {status.toUpperCase()}
      </Text>
    </View>
  );
}

const STATUS_TONES = {
  Active: { color: colors.success, background: ICON_TONES.verified.soft },
  Inactive: { color: colors.error, background: colors.errorSoft },
};

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  title: { ...typography.title, color: colors.heading },
  sectionTitle: { ...typography.label, color: colors.heading },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  caption: { ...typography.caption, color: colors.textSecondary },
  value: { ...typography.label, color: colors.text },
  amount: { ...typography.label, color: colors.primary },
  link: { ...typography.label, color: colors.primary },
  error: { ...typography.body, color: colors.error },
  errorBox: { marginTop: spacing.sm },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  card: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  planIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: { flex: 1 },
  planName: { ...typography.heading, color: colors.heading },
  pill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  pillText: { ...typography.caption, fontFamily: brand.fonts.semibold },
  // The 7-day warning, in the soft gold box Edit Profile uses for notes.
  notice: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
  },
  noticeText: { ...typography.label, color: colors.text },
  dates: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  loader: { marginTop: spacing.sm },
  purchase: { marginTop: spacing.sm, gap: 2 },
  purchaseTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  footnote: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  button: { marginTop: spacing.lg },
});
