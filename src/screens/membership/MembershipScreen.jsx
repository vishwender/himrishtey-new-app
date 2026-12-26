import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQueries, useQuery } from '@tanstack/react-query';
import {
  Check,
  ChevronRight,
  CircleArrowUp,
  Columns3,
  Crown,
} from 'lucide-react-native';

import DuotoneIcon from '../../components/DuotoneIcon';
import {
  getMembershipPlans,
  getMemberships,
  getRecentPurchases,
} from '../../api/membershipApi';
import AccountRow from '../../components/account/AccountRow';
import AppButton from '../../components/AppButton';
import SectionTitle from '../../components/profile/SectionTitle';
import Screen from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import { queryKeys } from '../../query/keys';
import useCurrentMember from '../../query/useCurrentMember';
import {
  brand,
  colors,
  ICON_TONES,
  iconTone,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import { currentMembership, nextUpgrade, purchaseView } from './membershipFeed';
import { planIcon, tierIcon } from './tierIcon';

// "My Membership" (signed-in stack; opened from the header's photo menu
// and the membership-expiry reminder): one card with the current plan from
// the profile (its tier icon, status pill, a note when 7 days or fewer are
// left, dates and days remaining) and
// the last verified purchases, then View Membership Plans. The profile
// (useCurrentMember, read only: the session's `user` is shown until it
// loads) and memberships/purchases are cached queries, refetched each time
// the screen is shown again and on pull to refresh, each on its own: a
// failed one shows its own message and Retry and keeps what it loaded last.
//
// Below the card, the next membership type up from the member's
// (nextUpgrade), when there is one: Upgrade Now opens Membership Plans with
// that type selected. It needs the types and every type's plans (the cached
// queries Membership Plans and Compare Plans use); until they load, or if
// they fail, it is left out, as the buttons below still lead to the plans.
// Then a Compare Plans row and View Membership Plans.
export default function MembershipScreen() {
  const { user } = useAuth();
  const navigation = useNavigation();
  const memberId = user?.id;
  const [refreshing, setRefreshing] = useState(false);
  const profileQuery = useCurrentMember();
  const purchasesQuery = useQuery({
    queryKey: queryKeys.membershipPurchases(memberId),
    queryFn: getRecentPurchases,
  });
  const typesQuery = useQuery({
    queryKey: queryKeys.membershipTypes(memberId),
    queryFn: getMemberships,
  });
  const types = typesQuery.data ?? [];
  const planQueries = useQueries({
    queries: types.map(type => ({
      queryKey: queryKeys.membershipPlans(memberId, type.id),
      queryFn: async () => (await getMembershipPlans(type.id)).plans,
      staleTime: Infinity,
    })),
  });
  const profile = profileQuery.data ?? null;
  const purchases = purchasesQuery.data ?? null;
  const errors = {
    ...(profileQuery.isError
      ? { profile: 'Unable to refresh membership details.' }
      : {}),
    ...(purchasesQuery.isError
      ? { purchases: 'Unable to load recent verified purchases.' }
      : {}),
  };
  const loading = profileQuery.isFetching || purchasesQuery.isFetching;

  const load = () =>
    Promise.all([profileQuery.refetch(), purchasesQuery.refetch()]);
  // The upgrade's data: the types, and the plans that failed (or all).
  const loadUpgrade = allPlans =>
    Promise.all([
      typesQuery.refetch(),
      ...planQueries
        .filter(query => allPlans || query.isError)
        .map(query => query.refetch()),
    ]);
  useRefetchOnFocus(() => Promise.all([load(), loadUpgrade(false)]));

  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([load(), loadUpgrade(true)]);
    } finally {
      setRefreshing(false);
    }
  };

  const details = currentMembership(profile || user);
  const upgrade = nextUpgrade(
    profile || user,
    types,
    planQueries.map(query => query.data),
  );
  // The plan's tier icon, as on Membership Plans; the crown without a plan.
  const PlanIcon = details.hasPlan ? planIcon(profile || user) : Crown;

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
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
          />
        }
      >
        <Text style={styles.title} accessibilityRole="header">
          My Membership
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
              <DuotoneIcon icon={PlanIcon} size={22} />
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
          <Text style={styles.sectionTitle}>Recent Verified Purchases</Text>
          {retry('purchases', 'Retry purchases')}
          {purchasesQuery.isPending && purchasesQuery.isFetching ? (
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

        {upgrade ? (
          <View style={styles.card}>
            <SectionTitle
              title={`Upgrade to ${upgrade.shortName}`}
              icon={tierIcon(upgrade.name)}
            />
            <View style={styles.gains} accessibilityRole="list">
              {upgrade.gains.map(gain => (
                <View key={gain} style={styles.gain}>
                  <Check size={18} color={colors.success} />
                  <Text style={[styles.value, styles.fill]}>{gain}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.price}>{`Plans from ${upgrade.price}`}</Text>
            {upgrade.total ? (
              <Text style={styles.caption}>
                {`${upgrade.total} with GST and platform fee`}
              </Text>
            ) : null}
            {details.hasPlan && details.status === 'Active' ? (
              // The API starts a bought plan at once; days left are not added.
              <Text style={styles.footnote}>
                The new plan starts when you pay and replaces your current plan
                and its remaining days.
              </Text>
            ) : null}
            <AppButton
              title="Upgrade Now"
              icon={CircleArrowUp}
              onPress={() =>
                navigation.navigate('MembershipPlans', {
                  typeId: upgrade.typeId,
                })
              }
              style={styles.upgrade}
            />
          </View>
        ) : null}

        <View style={[styles.card, styles.compare]}>
          <AccountRow
            icon={Columns3}
            title="Compare Plans"
            subtitle="See prices and services side by side"
            onPress={() => navigation.navigate('MembershipCompare')}
          />
        </View>

        <AppButton
          title="View Membership Plans"
          icon={ChevronRight}
          variant={upgrade ? 'secondary' : 'primary'}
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
  gains: { gap: spacing.sm, marginTop: spacing.md },
  gain: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  price: {
    ...typography.heading,
    color: colors.primary,
    marginTop: spacing.md,
  },
  upgrade: { marginTop: spacing.md },
  compare: { paddingVertical: 0, paddingHorizontal: spacing.md },
  button: { marginTop: spacing.lg },
});
