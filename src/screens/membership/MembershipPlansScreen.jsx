import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Columns3,
  LifeBuoy,
  PhoneCall,
  ShoppingBag,
} from 'lucide-react-native';

import DuotoneIcon from '../../components/DuotoneIcon';
import {
  createPurchase,
  getMembershipPlans,
  getMemberships,
  getPendingPurchases,
  requestCallback,
  verifyPurchase,
} from '../../api/membershipApi';
import { getCurrentMember } from '../../api/authApi';
import AppButton from '../../components/AppButton';
import AccountRow from '../../components/account/AccountRow';
import ConfirmingPayment from '../../components/ConfirmingPayment';
import Screen from '../../components/Screen';
import TopiLoader from '../../components/TopiLoader';
import SectionTitle from '../../components/profile/SectionTitle';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import { queryKeys } from '../../query/keys';
import { useStoreMember } from '../../query/useCurrentMember';
import { logEvent } from '../../services/analytics';
import { openCheckout, requestKey } from '../../services/payments';
import {
  brand,
  colors,
  iconTone,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import {
  callbackWaitMessage,
  planServices,
  membershipName,
  membershipPhrase,
  planView,
  sortMembershipTypes,
  termsPoints,
  typePrice,
} from './membershipFeed';
import { tierIcon } from './tierIcon';

// The membership types two to a row (the last row may hold one).
function pairs(items) {
  const rows = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

// A heading and its items, each after a crimson dot; nothing when empty.
function BulletList({ title, items }) {
  if (!items.length) {
    return null;
  }
  return (
    <View accessibilityRole="list">
      <Text style={styles.listTitle}>{title}</Text>
      {items.map((item, index) => (
        <View key={`${index}-${item}`} style={styles.bulletRow}>
          <View style={styles.bullet} />
          <Text style={[styles.value, styles.fill]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

// "Membership Plans" (signed-in stack; from My Membership and Contact
// Details' 403): the membership types as tiles, two to a row, each with its
// price (typePrice), a note below them saying it is before GST and the
// platform fee. Every type's plans load once when the screen opens (cached
// queries shared with My Membership and Compare Plans; a type whose plans
// failed shows no price, and selecting it tries again). Selecting a type
// shows its plans (tapping it again deselects it), one type at a time. Pull
// to refresh clears the selection and reloads everything. The types are a
// cached query, refetched each time the screen is shown again. Selecting a
// type scrolls its card (below the tiles) into view.
//
// Below the tiles, a card shows the selected type: its name (with its tier
// icon, as on the tile), description,
// its services (`plan_guide`, split by planServices) as bullets, its plans
// and its terms (split into sentences by termsPoints) as bullets. With none
// selected, a hint says to choose one.
//
// Each plan card shows, when the API adds GST and the platform fee (as the
// website does for this brand), the plan price, each charge and the total
// payable (planView's `charges` and `total`). Buy first asks to confirm the
// amount (confirmBuy), then starts a purchase at the total shown (409 when
// it has changed: the plans reload), opens Razorpay's screen, then has the API confirm the
// payment and start the membership. The purchase is checked once before the
// screen opens, so one already paid (e.g. the app closed too soon) is not
// paid again. Purchases left pending are checked when this screen opens.
//
// Compare Plans, below the tiles, opens MembershipCompare (every type's
// services side by side).
//
// "Need Help Choosing?" asks for a callback (memberships/callback-request)
// after a confirmation; the API allows one every 10 minutes (429 says how
// long to wait).
// The Request a Callback icon rings this long after the plans have loaded.
const CALLBACK_RING_DELAY = 600;
// Pending purchases checked when the screen opens (most were never paid).
const MAX_PENDING_CHECKS = 3;
const UNCONFIRMED =
  'Your payment is not confirmed yet. Please do not pay again: it is checked each time you open Membership Plans.';

export default function MembershipPlansScreen({ route }) {
  const { user } = useAuth();
  const memberId = user?.id;
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  // My Membership's upgrade opens this with its type already selected.
  const [openId, setOpenId] = useState(route?.params?.typeId ?? null);
  const [calling, setCalling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const callbackLock = useRef(false);
  // The plan being bought (its key), one at a time.
  const [buying, setBuying] = useState(null);
  const buyLock = useRef(false);
  // Razorpay has taken the payment, and the API is confirming it.
  const [confirming, setConfirming] = useState(false);
  const storeMember = useStoreMember();
  const { refresh: refreshReminders } = useNotifications();
  const alive = useRef(true);
  const scrollRef = useRef(null);
  // Set when a type is selected: the details card scrolls into view once
  // it is laid out (not on refresh or deselection).
  const scrollPending = useRef(openId !== null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const typesQuery = useQuery({
    queryKey: queryKeys.membershipTypes(memberId),
    queryFn: getMemberships,
    // Free, Normal, Premium, Premium Plus (the API sends them by id).
    select: list =>
      sortMembershipTypes(list).map(type => ({
        ...type,
        name: membershipName(type?.name),
      })),
  });
  const memberships = typesQuery.data ?? [];
  const loading = typesQuery.isPending && typesQuery.isFetching;
  const error = typesQuery.isError
    ? typesQuery.error?.message || 'Unable to load membership plans.'
    : '';
  useRefetchOnFocus(() => typesQuery.refetch());

  // Every type's plans, loaded once, for the prices on the tiles.
  const typePlans = useQueries({
    queries: memberships.map(membership => ({
      queryKey: queryKeys.membershipPlans(memberId, membership.id),
      queryFn: async () => (await getMembershipPlans(membership.id)).plans,
      staleTime: Infinity,
    })),
  }).map(query => query.data);
  const extraCharges = typePlans.some(plans =>
    plans?.some(plan => planView(plan).charges.length > 0),
  );

  // The selected type's plans: the same cached query.
  const plansQuery = useQuery({
    queryKey: queryKeys.membershipPlans(memberId, openId),
    queryFn: async () => (await getMembershipPlans(openId)).plans,
    enabled: openId !== null,
    staleTime: Infinity,
  });

  // Pull to refresh clears the selection, then reloads the types and every
  // type's plans.
  const refresh = async () => {
    setOpenId(null);
    scrollPending.current = false;
    setRefreshing(true);
    try {
      await Promise.all([
        typesQuery.refetch(),
        queryClient.refetchQueries({
          queryKey: queryKeys.membershipPlans(memberId),
        }),
      ]);
    } finally {
      if (alive.current) {
        setRefreshing(false);
      }
    }
  };

  const toggle = id => {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    scrollPending.current = true;
  };

  const sendCallback = async () => {
    if (callbackLock.current) {
      return;
    }
    callbackLock.current = true;
    setCalling(true);
    try {
      const result = await requestCallback();
      if (alive.current) {
        Alert.alert(
          'Request sent',
          result?.message ||
            'Your callback request has been sent successfully.',
        );
      }
    } catch (err) {
      if (alive.current) {
        const wait =
          err?.status === 429
            ? callbackWaitMessage(err?.original?.response?.data?.retry_after)
            : '';
        Alert.alert(
          'Unable to request callback',
          [
            err?.message ||
              'Unable to send the callback request. Please try again.',
            wait,
          ]
            .filter(Boolean)
            .join(' '),
        );
      }
    } finally {
      callbackLock.current = false;
      if (alive.current) {
        setCalling(false);
      }
    }
  };

  const confirmCallback = () => {
    if (callbackLock.current) {
      return;
    }
    Alert.alert(
      'Request a callback?',
      `Would you like the ${brand.name} team to contact you about membership plans?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Request Callback', onPress: sendCallback },
      ],
    );
  };

  const openMembership =
    memberships.find(membership => membership.id === openId) || null;
  const openPlans = openMembership ? plansQuery.data : undefined;

  // The details card is a direct child of the scroll content, so its y is
  // its offset in the list; a little space is left above it.
  const scrollToDetails = event => {
    if (!scrollPending.current) {
      return;
    }
    scrollPending.current = false;
    scrollRef.current?.scrollTo({
      y: Math.max(0, event.nativeEvent.layout.y - spacing.md),
      animated: true,
    });
  };

  // A membership has started: refresh the profile everywhere, the recent
  // purchases, and the wallet (some plans add to it).
  const membershipStarted = async purchase => {
    Alert.alert(
      'Membership activated',
      `Your ${membershipPhrase(purchase.plan_name)} is now active.`,
    );
    queryClient.invalidateQueries({
      queryKey: queryKeys.membershipPurchases(memberId),
    });
    ['balance', 'transactions'].forEach(part =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.wallet(memberId, part),
      }),
    );
    refreshReminders();
    try {
      storeMember(await getCurrentMember());
    } catch {
      // Screens showing the profile load it again when they open.
    }
  };

  const checkPending = async () => {
    if (memberId == null || buyLock.current) {
      return;
    }
    try {
      const pending = await getPendingPurchases();
      for (const { id } of pending.slice(0, MAX_PENDING_CHECKS)) {
        const purchase = await verifyPurchase(id);
        if (purchase?.status === 'paid' && !purchase.already_processed) {
          await membershipStarted(purchase);
        }
      }
    } catch {
      // Checked again next time.
    }
  };
  const checkPendingRef = useRef(checkPending);
  checkPendingRef.current = checkPending;
  useEffect(() => {
    checkPendingRef.current();
  }, [memberId]);

  // Buy asks first, with the amount to pay (and its breakdown when there
  // are charges), then pays it.
  const confirmBuy = view => {
    if (buyLock.current) {
      return;
    }
    if (!view.amountInPaise) {
      Alert.alert('Buy membership', 'This plan cannot be bought in the app.');
      return;
    }
    const payable = view.total || view.price;
    const lines = view.total
      ? [
          ...view.charges.map(([label, value]) => `${label}: ${value}`),
          `Total payable: ${view.total}`,
        ]
      : [`Price: ${payable}`];
    Alert.alert('Confirm payment', `${view.name}\n\n${lines.join('\n')}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: `Pay ${payable}`, onPress: () => buy(view) },
    ]);
  };

  const buy = async view => {
    if (buyLock.current) {
      return;
    }
    if (!view.amountInPaise) {
      Alert.alert('Buy membership', 'This plan cannot be bought in the app.');
      return;
    }
    buyLock.current = true;
    setBuying(view.key);
    try {
      let purchase;
      let checked;
      try {
        purchase = await createPurchase(
          view.id,
          view.amountInPaise,
          requestKey(),
        );
        checked = await verifyPurchase(purchase.id);
      } catch (err) {
        if (err?.status === 409) {
          queryClient.invalidateQueries({
            queryKey: queryKeys.membershipPlans(memberId),
          });
        }
        Alert.alert(
          err?.status === 409 ? 'Price changed' : 'Unable to start payment',
          err?.message || 'Please try again.',
        );
        return;
      }
      if (checked?.status === 'paid') {
        await membershipStarted(checked);
        return;
      }
      // Analytics: price in rupees and the plan's name (Firebase keeps up to
      // 100 characters of a value), never payment or member details.
      const money = {
        currency: 'INR',
        value: (Number(purchase.amount_in_paise) || 0) / 100,
        type: 'membership',
        plan: String(view.name || '')
          .trim()
          .slice(0, 100),
      };
      logEvent('begin_checkout', money);
      try {
        await openCheckout({
          key: purchase.razorpay_key,
          orderId: purchase.order_id,
          amountInPaise: purchase.amount_in_paise,
          description: membershipPhrase(view.name),
          member: user,
        });
      } catch (err) {
        logEvent('membership_failed', {
          ...money,
          reason: err.cancelled ? 'cancelled' : 'failed',
        });
        Alert.alert(
          err.cancelled ? 'Payment cancelled' : 'Payment failed',
          err.cancelled ? 'Your membership has not changed.' : err.message,
        );
        return;
      }
      setConfirming(true);
      let result = null;
      try {
        result = await verifyPurchase(purchase.id);
      } catch {
        // Told below; checked again when the screen opens.
      }
      setConfirming(false);
      if (result?.status === 'paid') {
        logEvent('purchase', money);
        await membershipStarted(result);
      } else {
        logEvent('membership_failed', { ...money, reason: 'unconfirmed' });
        Alert.alert('Payment not confirmed yet', UNCONFIRMED);
      }
    } finally {
      buyLock.current = false;
      if (alive.current) {
        setBuying(null);
      }
    }
  };

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
          />
        }
      >
        <Text style={styles.muted}>
          Explore available membership plans and their benefits.
        </Text>

        {loading ? (
          <TopiLoader
            message="Loading membership plans..."
            style={styles.loader}
          />
        ) : null}
        {error ? (
          <View accessibilityLiveRegion="polite">
            <Text style={styles.error}>{error}</Text>
            <Pressable
              onPress={() => typesQuery.refetch()}
              style={styles.retry}
              accessibilityRole="button"
            >
              <Text style={styles.link}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {!loading && !error && !memberships.length ? (
          <Text style={styles.empty}>
            No membership plans are currently available.
          </Text>
        ) : null}

        {memberships.length ? (
          <View style={styles.grid}>
            {pairs(memberships).map((row, rowIndex) => (
              <View key={row.map(m => m.id).join('-')} style={styles.gridRow}>
                {row.map((membership, column) => {
                  const selected = openId === membership.id;
                  const Icon = tierIcon(membership.name);
                  const price = typePrice(
                    membership.name,
                    typePlans[rowIndex * 2 + column],
                  );
                  return (
                    <Pressable
                      key={String(membership.id)}
                      onPress={() => toggle(membership.id)}
                      style={[
                        styles.tile,
                        { backgroundColor: iconTone(Icon).soft },
                        selected && styles.tileSelected,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={membership.name}
                      accessibilityValue={price ? { text: price } : undefined}
                    >
                      <View style={styles.tileIcon}>
                        <DuotoneIcon icon={Icon} size={22} />
                      </View>
                      {selected ? (
                        // Screen readers already hear "selected".
                        <View
                          style={styles.check}
                          testID="selected-check"
                          accessibilityElementsHidden
                          importantForAccessibility="no-hide-descendants"
                        >
                          <Check
                            size={14}
                            strokeWidth={3}
                            color={colors.onPrimary}
                          />
                        </View>
                      ) : null}
                      <View>
                        <Text style={styles.tileName}>{membership.name}</Text>
                        {price ? (
                          <Text style={styles.tilePrice}>{price}</Text>
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}
                {row.length < 2 ? <View style={styles.fill} /> : null}
              </View>
            ))}
          </View>
        ) : null}

        {extraCharges ? (
          <Text style={styles.chargesNote}>
            Prices do not include 18% GST and the 2% platform fee.
          </Text>
        ) : null}

        {memberships.length ? (
          // A row that leads to a page, not a button like Request a Callback.
          <View style={[styles.card, styles.compare]}>
            <AccountRow
              icon={Columns3}
              title="Compare Plans"
              subtitle="See prices and services side by side"
              onPress={() => navigation.navigate('MembershipCompare')}
            />
          </View>
        ) : null}

        {memberships.length && !openMembership ? (
          <Text style={styles.hint}>
            Choose a membership type to see its plans.
          </Text>
        ) : null}

        {openMembership ? (
          // Keyed by type, so a newly selected type lays out (and scrolls)
          // again even where the previous card was.
          <View
            key={String(openMembership.id)}
            style={[styles.card, styles.details]}
            onLayout={scrollToDetails}
          >
            <SectionTitle
              title={openMembership.name}
              icon={tierIcon(openMembership.name)}
            />
            {openMembership.plan_description ? (
              <Text style={styles.description}>
                {openMembership.plan_description.trim()}
              </Text>
            ) : null}
            <BulletList
              title="Services"
              items={planServices(openMembership.plan_guide)}
            />
            {plansQuery.isPending && plansQuery.isFetching ? (
              <ActivityIndicator
                color={colors.primary}
                style={styles.loader}
                accessibilityLabel="Loading plans"
              />
            ) : null}
            {plansQuery.isError ? (
              <View accessibilityLiveRegion="polite">
                <Text style={styles.error}>
                  {plansQuery.error?.message || 'Unable to load plans.'}
                </Text>
                <Pressable
                  onPress={() => plansQuery.refetch()}
                  style={styles.retry}
                  accessibilityRole="button"
                  accessibilityLabel={`Retry ${openMembership.name} plans`}
                >
                  <Text style={styles.link}>Retry</Text>
                </Pressable>
              </View>
            ) : null}
            {openPlans && !openPlans.length ? (
              <Text style={styles.empty}>No plans available.</Text>
            ) : null}
            {(openPlans || []).map(plan => {
              const view = planView(plan);
              return (
                <View key={view.key} style={styles.planCard}>
                  <Text style={styles.planName}>{view.name}</Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.price}>{view.price}</Text>
                    {view.discount ? (
                      <Text style={styles.discount}>{view.discount}</Text>
                    ) : null}
                  </View>
                  {view.regularPrice ? (
                    <Text style={styles.caption}>{view.regularPrice}</Text>
                  ) : null}
                  {view.total ? (
                    <View style={styles.charges}>
                      {view.charges.map(([label, value]) => (
                        <View key={label} style={styles.detailRow}>
                          <Text style={styles.muted}>{label}</Text>
                          <Text style={styles.value}>{value}</Text>
                        </View>
                      ))}
                      <View style={[styles.detailRow, styles.totalRow]}>
                        <Text style={styles.totalLabel}>Total payable</Text>
                        <Text style={styles.totalValue}>{view.total}</Text>
                      </View>
                    </View>
                  ) : null}
                  <View style={styles.divider} />
                  {view.rows.map(([label, value]) => (
                    <View key={label} style={styles.detailRow}>
                      <Text style={styles.muted}>{label}</Text>
                      <Text style={styles.value}>{value}</Text>
                    </View>
                  ))}
                  <AppButton
                    title={`Buy ${view.name}`}
                    icon={ShoppingBag}
                    size="small"
                    onPress={() => confirmBuy(view)}
                    loading={buying === view.key}
                    disabled={buying !== null}
                    style={styles.buy}
                  />
                </View>
              );
            })}
            <BulletList
              title="Terms & Conditions"
              items={termsPoints(openMembership.terms_and_conditions)}
            />
          </View>
        ) : null}

        {!loading ? (
          <View style={[styles.card, styles.help]}>
            <SectionTitle title="Need Help Choosing?" icon={LifeBuoy} />
            <Text style={styles.muted}>
              Request a callback to discuss membership options.
            </Text>
            <AppButton
              title="Request a Callback"
              icon={PhoneCall}
              iconAnimation="ring"
              iconAnimateOnMount={CALLBACK_RING_DELAY}
              variant="secondary"
              onPress={confirmCallback}
              loading={calling}
              style={styles.buy}
            />
          </View>
        ) : null}
      </ScrollView>
      <ConfirmingPayment visible={confirming} />
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  fill: { flex: 1 },
  muted: { ...typography.body, color: colors.textSecondary },
  caption: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  value: { ...typography.label, color: colors.text },
  link: { ...typography.label, color: colors.primary },
  error: { ...typography.body, color: colors.error, marginTop: spacing.md },
  retry: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  loader: { marginVertical: spacing.lg },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  card: {
    marginTop: spacing.lg,
    overflow: 'hidden',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    // overflow: 'hidden' does not clip the card's own shadow on Android
    // (it would on iOS).
    ...shadows.card,
  },
  grid: { marginTop: spacing.lg, gap: spacing.sm },
  gridRow: { flexDirection: 'row', gap: spacing.sm },
  tile: {
    flex: 1,
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  // Each tile is filled with its tier icon's pale tint (set inline).
  // Selected: a crimson outline on that tint (2 dp, padding 1 less so the
  // content does not move), plus the check.
  tileSelected: {
    borderWidth: 2,
    padding: spacing.md - 1,
    borderColor: colors.primary,
  },
  // The selected tile's check: white on crimson, as on a selected chip, in
  // the top-right corner level with the tier icon (40 dp, so 8 dp down).
  check: {
    position: 'absolute',
    top: spacing.md - 1 + spacing.sm,
    right: spacing.md - 1,
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  tileIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  tileName: { ...typography.button, color: colors.text },
  tilePrice: {
    ...typography.label,
    color: colors.textSecondary,
    marginTop: 2,
  },
  chargesNote: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  hint: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
  details: { gap: spacing.md, padding: spacing.lg },
  description: { ...typography.body, color: colors.text },
  listTitle: {
    ...typography.button,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  // Centred on the first line of the item's text (typography.label: 20 high).
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
    backgroundColor: colors.primary,
  },
  planCard: {
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  planName: { ...typography.button, color: colors.text },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  price: { ...typography.title, color: colors.primary },
  discount: {
    ...typography.caption,
    color: colors.success,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceSoft,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  // The price breakdown: a soft box below the price.
  charges: {
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSoft,
  },
  totalRow: {
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  totalLabel: { ...typography.label, color: colors.heading },
  totalValue: { ...typography.label, color: colors.primary },
  buy: { marginTop: spacing.sm },
  compare: { paddingHorizontal: spacing.md },
  help: { gap: spacing.xs, padding: spacing.lg },
});
