import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Crown, Lock, LockOpen, Wallet } from 'lucide-react-native';

import AppButton from '../AppButton';
import SectionTitle from './SectionTitle';
import { TAP_ANIMATIONS } from '../tapMotion';
import useReduceMotion from '../../hooks/useReduceMotion';
import { getContactQuote, unlockContact } from '../../api/memberApi';
import { colors, radius, shadows, spacing, typography } from '../../theme';

// The dialog opens once the Unlock button's icon animation has played.
const UNLOCK_ANIMATION_TIME = TAP_ANIMATIONS.unlock.duration;

const FIELDS = [
  ['Phone Number', 'mobile_number'],
  ['Email Address', 'email'],
  ['Alternate Number', 'alternate_number'],
  ['WhatsApp Number', 'whatsapp_number'],
];

// Hides raw server errors (SQL, stack traces) behind a plain message.
function unlockMessage(error) {
  const message = error?.message || '';
  if (
    error?.status >= 500 ||
    /SQLSTATE|\bSQL:|Stack trace|Connection:|Database:/i.test(message)
  ) {
    return 'Unable to unlock contact details right now. Please try again later. Retrying will not charge twice.';
  }
  return (
    message ||
    'The unlock could not be confirmed. Retrying will not charge twice.'
  );
}

// Whether the quoted unlock can go ahead. The API's can_afford compares the
// balance with the price even for a contact already unlocked, which reopens
// free whatever the balance.
export function canUnlock(quote) {
  return Boolean(quote && (quote.already_unlocked || quote.can_afford));
}

// Contact details of another member, hidden until unlocked with wallet
// coins. "Unlock" opens a dialog with the price and wallet balance (quote),
// then unlocks at that price; reopening an unlocked contact is free.
// When the coins are not enough (quote says so, or the unlock returns 402)
// it offers "View Wallet"; a 403 (no active membership) offers "View
// Membership Plans".
export default function ContactDetails({ memberId }) {
  const navigation = useNavigation();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const alive = useRef(true);
  const quoteRequest = useRef(0);
  const lock = useRef(false);
  const reduceMotion = useReduceMotion();
  // The wait for the icon animation before the dialog opens.
  const openTimer = useRef(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(openTimer.current);
    };
  }, []);

  const loadQuote = async () => {
    const request = ++quoteRequest.current;
    setQuoting(true);
    setQuote(null);
    setError(null);
    try {
      const data = await getContactQuote(memberId);
      if (alive.current && request === quoteRequest.current) {
        setQuote(data);
      }
    } catch (err) {
      if (alive.current && request === quoteRequest.current) {
        setError({ status: err?.status, message: unlockMessage(err) });
      }
    } finally {
      if (alive.current && request === quoteRequest.current) {
        setQuoting(false);
      }
    }
  };

  // Opens the dialog and asks for the price, after the button's unlock
  // animation (UNLOCK_ANIMATION_TIME), or at once with Remove animations on.
  // A tap while waiting does nothing more.
  const openDialog = () => {
    if (lock.current || result || openTimer.current) {
      return;
    }
    const open = () => {
      openTimer.current = null;
      if (!alive.current) {
        return;
      }
      setDialogOpen(true);
      loadQuote();
    };
    if (reduceMotion) {
      open();
      return;
    }
    openTimer.current = setTimeout(open, UNLOCK_ANIMATION_TIME);
  };

  const closeDialog = () => {
    if (lock.current) {
      return;
    }
    quoteRequest.current += 1;
    setQuoting(false);
    setQuote(null);
    setDialogOpen(false);
  };

  const unlock = async () => {
    if (lock.current || result || !canUnlock(quote)) {
      return;
    }
    lock.current = true;
    setUnlocking(true);
    setError(null);
    try {
      const data = await unlockContact(memberId, quote.price);
      if (!data?.contact_details) {
        throw new Error('');
      }
      if (alive.current) {
        setResult(data);
        setDialogOpen(false);
      }
    } catch (err) {
      if (alive.current) {
        setQuote(null);
        setDialogOpen(false);
        setError({
          status: err?.status,
          message: unlockMessage(err),
          data: err?.original?.response?.data?.data,
        });
      }
    } finally {
      lock.current = false;
      if (alive.current) {
        setUnlocking(false);
      }
    }
  };

  const short = error?.status === 402 && error.data ? error.data : null;

  const openWallet = () => {
    closeDialog();
    navigation.navigate('Wallet');
  };

  const openPlans = () => {
    closeDialog();
    navigation.navigate('MembershipPlans');
  };

  return (
    <View style={styles.card}>
      <SectionTitle title="Contact Details" icon={result ? undefined : Lock} />

      {result ? (
        <>
          {FIELDS.map(([label, key]) => (
            <View key={key} style={styles.row}>
              <Text style={styles.label}>{label}</Text>
              <Text selectable style={styles.value}>
                {String(result.contact_details[key] || '').trim() ||
                  'Not provided'}
              </Text>
            </View>
          ))}
          <Text style={styles.note}>
            {result.already_unlocked
              ? 'Previously unlocked. No coins deducted.'
              : `Contact unlocked. ${result.coins_deducted} coins deducted.`}{' '}
            Wallet balance: {result.wallet_balance} coins.
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.note}>
            Contact details are private. Unlock access using your wallet.
          </Text>
          <View style={styles.row}>
            <Text style={styles.label}>Phone Number</Text>
            <Text style={styles.value}>••••••••••</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>Email Address</Text>
            <Text style={styles.value}>••••••@••••</Text>
          </View>
          {error && !dialogOpen ? (
            <View accessibilityLiveRegion="polite">
              <Text style={styles.error}>{error.message}</Text>
              {short ? (
                <Text style={styles.note}>
                  Required: {short.required_coins} coins. Wallet balance:{' '}
                  {short.wallet_balance} coins.
                </Text>
              ) : null}
              {error.status === 402 ? (
                <AppButton
                  title="View Wallet"
                  icon={Wallet}
                  variant="secondary"
                  onPress={openWallet}
                  style={styles.linkButton}
                />
              ) : null}
              {error.status === 403 ? (
                <AppButton
                  title="View Membership Plans"
                  icon={Crown}
                  variant="secondary"
                  onPress={openPlans}
                  style={styles.linkButton}
                />
              ) : null}
            </View>
          ) : null}
          <AppButton
            title={error ? 'Retry unlock' : 'Unlock contact details'}
            icon={LockOpen}
            iconAnimation="unlock"
            onPress={openDialog}
            loading={unlocking}
            disabled={!memberId}
          />
          <Text style={styles.note}>
            Wallet coins may be deducted. Previously unlocked contacts are free
            to reopen.
          </Text>
        </>
      )}

      <Modal
        visible={dialogOpen}
        transparent
        animationType="fade"
        onRequestClose={closeDialog}
      >
        <View style={styles.overlay}>
          <View style={styles.dialog} accessibilityViewIsModal>
            <Text style={styles.title} accessibilityRole="header">
              Unlock Profile
            </Text>
            {quote ? (
              <>
                <Text style={styles.value}>
                  {quote.profile?.full_name || 'Member'}
                </Text>
                <View style={styles.row}>
                  <Text style={styles.label}>Profile view price</Text>
                  <Text style={styles.value}>{`${quote.price} coins`}</Text>
                </View>
                <View style={styles.row}>
                  <Text style={styles.label}>Wallet balance</Text>
                  <Text
                    style={styles.value}
                  >{`${quote.wallet_balance} coins`}</Text>
                </View>
                <Text style={styles.note}>
                  {quote.already_unlocked
                    ? 'Already unlocked. No additional charge.'
                    : 'The server checks your balance and the price again when you unlock.'}
                </Text>
                {!canUnlock(quote) ? (
                  <>
                    <Text style={styles.error}>
                      Insufficient wallet balance.
                    </Text>
                    <AppButton
                      title="View Wallet"
                      icon={Wallet}
                      variant="secondary"
                      onPress={openWallet}
                    />
                  </>
                ) : null}
              </>
            ) : null}
            {quoting ? (
              <ActivityIndicator
                color={colors.primary}
                accessibilityLabel="Loading profile view price"
              />
            ) : null}
            {error ? <Text style={styles.error}>{error.message}</Text> : null}
            {error?.status === 403 ? (
              <AppButton
                title="View Membership Plans"
                icon={Crown}
                variant="secondary"
                onPress={openPlans}
              />
            ) : null}
            {!quoting && !quote ? (
              <AppButton
                title="Retry price"
                variant="secondary"
                onPress={loadQuote}
              />
            ) : null}
            <View style={styles.actions}>
              <AppButton
                title="Cancel"
                variant="secondary"
                onPress={closeDialog}
                disabled={unlocking}
                style={styles.action}
              />
              <AppButton
                title="Unlock"
                onPress={unlock}
                loading={unlocking}
                disabled={quoting || !canUnlock(quote)}
                style={styles.action}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  title: { ...typography.heading, color: colors.heading },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  label: { ...typography.body, color: colors.textSecondary },
  value: {
    ...typography.label,
    color: colors.text,
    flexShrink: 1,
    textAlign: 'right',
  },
  note: { ...typography.caption, color: colors.textSecondary },
  error: { ...typography.caption, color: colors.error },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.scrim,
  },
  dialog: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  linkButton: { marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1, paddingHorizontal: spacing.sm },
});
