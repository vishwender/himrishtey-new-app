import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { useFocusEffect } from '@react-navigation/native';
import { Check, LifeBuoy, PhoneCall } from 'lucide-react-native';

import {
  getMembershipPlans,
  getMemberships,
  requestCallback,
} from '../../api/membershipApi';
import AppButton from '../../components/AppButton';
import Screen from '../../components/Screen';
import SectionTitle from '../../components/profile/SectionTitle';
import {
  brand,
  colors,
  iconColor,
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
  planView,
  sortMembershipTypes,
  termsPoints,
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

// "Membership Plans" (signed-in stack; from Your Membership and Contact
// Details' 403): the membership types as tiles, two to a row. Selecting a
// type (tapping it again deselects it) loads its plans once (kept until pull
// to refresh, which clears them and reloads the types); one type is selected
// at a time. Version refs drop late results. Selecting a type scrolls its
// card (below the tiles) into view.
//
// Below the tiles, a card shows the selected type: its name (with its tier
// icon, as on the tile), description,
// its services (`plan_guide`, split by planServices) as bullets, its plans
// and its terms (split into sentences by termsPoints) as bullets. With none
// selected, a hint says to choose one.
//
// Payments are not built (no Razorpay yet): Buy says buying a membership is
// not available in the app.
//
// "Need Help Choosing?" asks for a callback (memberships/callback-request)
// after a confirmation; the API allows one every 10 minutes (429 says how
// long to wait).
// The Request a Callback icon rings this long after the plans have loaded.
const CALLBACK_RING_DELAY = 600;

export default function MembershipPlansScreen() {
  const [memberships, setMemberships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState(null);
  const [plans, setPlans] = useState({});
  const [plansLoading, setPlansLoading] = useState(null);
  const [plansError, setPlansError] = useState({});
  const [calling, setCalling] = useState(false);
  const version = useRef(0);
  const plansVersion = useRef(0);
  const callbackLock = useRef(false);
  const alive = useRef(true);
  const scrollRef = useRef(null);
  // Set when a type is selected: the details card scrolls into view once
  // it is laid out (not on refresh or deselection).
  const scrollPending = useRef(false);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    const current = ++version.current;
    plansVersion.current += 1;
    setLoading(true);
    setError('');
    setPlans({});
    setPlansError({});
    setPlansLoading(null);
    setOpenId(null);
    scrollPending.current = false;
    try {
      const list = await getMemberships();
      if (current === version.current) {
        // Free, Normal, Premium, Premium Plus (the API sends them by id).
        setMemberships(
          sortMembershipTypes(list).map(type => ({
            ...type,
            name: membershipName(type?.name),
          })),
        );
      }
    } catch (err) {
      if (current === version.current) {
        setError(err?.message || 'Unable to load membership plans.');
      }
    } finally {
      if (current === version.current) {
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        version.current += 1;
        plansVersion.current += 1;
      };
    }, [load]),
  );

  const loadPlans = async id => {
    const current = ++plansVersion.current;
    setPlansLoading(id);
    setPlansError(previous => ({ ...previous, [id]: '' }));
    try {
      const data = await getMembershipPlans(id);
      if (current === plansVersion.current) {
        setPlans(previous => ({ ...previous, [id]: data.plans }));
      }
    } catch (err) {
      if (current === plansVersion.current) {
        setPlansError(previous => ({
          ...previous,
          [id]: err?.message || 'Unable to load plans.',
        }));
      }
    } finally {
      if (current === plansVersion.current) {
        setPlansLoading(null);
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
    if (!plans[id] && plansLoading !== id) {
      loadPlans(id);
    }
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
      'Request a callback',
      `Would you like the ${brand.name} team to contact you about membership plans?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Request Callback', onPress: sendCallback },
      ],
    );
  };

  const openMembership =
    memberships.find(membership => membership.id === openId) || null;
  const openPlans = openMembership ? plans[openMembership.id] : undefined;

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

  const buy = view =>
    Alert.alert(
      'Buy membership',
      `You selected ${view.name}. Buying a membership is not available in the app yet.`,
    );

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={load}
            colors={[colors.primary]}
          />
        }
      >
        <Text style={styles.title} accessibilityRole="header">
          Membership Plans
        </Text>
        <Text style={styles.muted}>
          Explore available membership plans and their benefits.
        </Text>

        {loading ? (
          <ActivityIndicator
            size="large"
            color={colors.primary}
            style={styles.loader}
            accessibilityLabel="Loading membership plans"
          />
        ) : null}
        {error ? (
          <View accessibilityLiveRegion="polite">
            <Text style={styles.error}>{error}</Text>
            <Pressable
              onPress={load}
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
            {pairs(memberships).map(row => (
              <View key={row.map(m => m.id).join('-')} style={styles.gridRow}>
                {row.map(membership => {
                  const selected = openId === membership.id;
                  const Icon = tierIcon(membership.name);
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
                    >
                      <View style={styles.tileIcon}>
                        <Icon size={22} color={iconColor(Icon)} />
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
                      <Text style={styles.tileName}>{membership.name}</Text>
                    </Pressable>
                  );
                })}
                {row.length < 2 ? <View style={styles.fill} /> : null}
              </View>
            ))}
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
            {plansLoading === openMembership.id ? (
              <ActivityIndicator
                color={colors.primary}
                style={styles.loader}
                accessibilityLabel="Loading plans"
              />
            ) : null}
            {plansError[openMembership.id] ? (
              <View accessibilityLiveRegion="polite">
                <Text style={styles.error}>
                  {plansError[openMembership.id]}
                </Text>
                <Pressable
                  onPress={() => loadPlans(openMembership.id)}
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
                  <View style={styles.divider} />
                  {view.rows.map(([label, value]) => (
                    <View key={label} style={styles.detailRow}>
                      <Text style={styles.muted}>{label}</Text>
                      <Text style={styles.value}>{value}</Text>
                    </View>
                  ))}
                  <AppButton
                    title={`Buy ${view.name}`}
                    onPress={() => buy(view)}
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
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  content: { padding: spacing.lg, paddingBottom: spacing.xl },
  fill: { flex: 1 },
  title: { ...typography.title, color: colors.heading },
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
  buy: { marginTop: spacing.sm },
  help: { gap: spacing.xs, padding: spacing.lg },
});
