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
import { ChevronDown, ChevronUp, PhoneCall } from 'lucide-react-native';

import {
  getMembershipPlans,
  getMemberships,
  requestCallback,
} from '../../api/membershipApi';
import AppButton from '../../components/AppButton';
import Screen from '../../components/Screen';
import { brand, colors, radius, spacing, typography } from '../../theme';
import { callbackWaitMessage, planView } from './membershipFeed';

// "Membership Plans" (signed-in stack; from Your Membership and Contact
// Details' 403): the membership types as an accordion. Opening a type loads
// its plans once (kept until pull to refresh, which clears them and reloads
// the types); one type is open at a time. Version refs drop late results.
//
// Payments are not built (no Razorpay yet): Buy says buying a membership is
// not available in the app.
//
// "Need Help Choosing?" asks for a callback (memberships/callback-request)
// after a confirmation; the API allows one every 10 minutes (429 says how
// long to wait).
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
    try {
      const list = await getMemberships();
      if (current === version.current) {
        setMemberships(list);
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
          'Request Sent',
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
          'Unable to Request Callback',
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
      'Request a Callback',
      `Would you like the ${brand.name} team to contact you about membership plans?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Request Callback', onPress: sendCallback },
      ],
    );
  };

  const buy = view =>
    Alert.alert(
      'Buy Membership',
      `You selected ${view.name}. Buying a membership is not available in the app yet.`,
    );

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <ScrollView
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

        {memberships.map(membership => {
          const open = openId === membership.id;
          const typePlans = plans[membership.id];
          const Chevron = open ? ChevronUp : ChevronDown;
          return (
            <View key={String(membership.id)} style={styles.card}>
              <Pressable
                onPress={() => toggle(membership.id)}
                style={styles.typeHeader}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                accessibilityLabel={membership.name}
              >
                <View style={styles.fill}>
                  <Text style={styles.typeName}>{membership.name}</Text>
                  {membership.plan_guide ? (
                    <Text style={styles.caption}>{membership.plan_guide}</Text>
                  ) : null}
                </View>
                <Chevron size={24} color={colors.primary} />
              </Pressable>

              {open ? (
                <View style={styles.expanded}>
                  {membership.plan_description ? (
                    <Text style={styles.caption}>
                      {membership.plan_description}
                    </Text>
                  ) : null}
                  {plansLoading === membership.id ? (
                    <ActivityIndicator
                      color={colors.primary}
                      style={styles.loader}
                      accessibilityLabel="Loading plans"
                    />
                  ) : null}
                  {plansError[membership.id] ? (
                    <View accessibilityLiveRegion="polite">
                      <Text style={styles.error}>
                        {plansError[membership.id]}
                      </Text>
                      <Pressable
                        onPress={() => loadPlans(membership.id)}
                        style={styles.retry}
                        accessibilityRole="button"
                        accessibilityLabel={`Retry ${membership.name} plans`}
                      >
                        <Text style={styles.link}>Retry</Text>
                      </Pressable>
                    </View>
                  ) : null}
                  {typePlans && !typePlans.length ? (
                    <Text style={styles.empty}>No plans available.</Text>
                  ) : null}
                  {(typePlans || []).map(plan => {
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
                          <Text style={styles.caption}>
                            {view.regularPrice}
                          </Text>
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
                  {membership.terms_and_conditions ? (
                    <Text style={styles.caption}>
                      {`Terms & Conditions:\n${membership.terms_and_conditions}`}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })}

        {!loading ? (
          <View style={[styles.card, styles.help]}>
            <Text style={styles.typeName}>Need Help Choosing?</Text>
            <Text style={styles.muted}>
              Request a callback to discuss membership options.
            </Text>
            <AppButton
              title="Request a Callback"
              icon={PhoneCall}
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
  },
  typeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 56,
    padding: spacing.lg,
  },
  typeName: { ...typography.heading, color: colors.text },
  expanded: {
    gap: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  planCard: {
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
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
