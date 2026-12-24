import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useQueries } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Gift,
  Plus,
  ShoppingBag,
  X,
} from 'lucide-react-native';

import DuotoneIcon from '../../components/DuotoneIcon';
import {
  createTopUpOrder,
  getWallet,
  getWalletOffers,
  getWalletTransactions,
} from '../../api/walletApi';
import AppButton from '../../components/AppButton';
import AppChipGroup from '../../components/AppChipGroup';
import AppTextInput from '../../components/AppTextInput';
import ConfirmingPayment from '../../components/ConfirmingPayment';
import Screen from '../../components/Screen';
import TopiLoader from '../../components/TopiLoader';
import { useAuth } from '../../context/AuthContext';
import { useNotifications } from '../../context/NotificationContext';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import { queryKeys } from '../../query/keys';
import { logEvent } from '../../services/analytics';
import { openCheckout } from '../../services/payments';
import { confirmTopUp, retryPendingTopUps } from '../../services/pendingTopUps';
import { walletBalance } from '../../services/reminders';
import {
  colors,
  ICON_ROLES,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import {
  ADD_AMOUNTS,
  formatMoney,
  offerView,
  parseTopUp,
  transactionView,
} from './walletFeed';

const SECTIONS = ['balance', 'offers', 'transactions'];
const MESSAGES = {
  balance: 'Unable to load your wallet balance.',
  offers: 'Unable to load wallet offers.',
  transactions: 'Unable to load wallet transactions.',
};
const UNCONFIRMED =
  'Your payment is not confirmed yet. Please do not pay again: it is checked each time you open your wallet.';

// "My Wallet" (signed-in stack, opened from the header's photo menu, the
// low-balance reminder and ContactDetails): balance with Add Money, wallet
// offers, and the transaction list. The three calls are cached queries,
// shown at once when the screen opens again and refreshed each time it is
// shown and on pull to refresh, each on its own: a failed one shows its own
// message and Retry, and keeps what it loaded last.
//
// Add Money: the amount sheet makes an order (createTopUpOrder), Razorpay's
// screen takes the payment, and the API confirms it before the wallet is
// credited (confirmTopUp). A payment that could not be confirmed is kept on
// the phone and tried again when this screen opens and on pull to refresh.
// Offers cannot be bought yet (the API has no call for it): Buy says so.
export default function WalletScreen() {
  const { user } = useAuth();
  const memberId = user?.id;
  const [refreshing, setRefreshing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  // A paid top-up is being confirmed.
  const [confirming, setConfirming] = useState(false);
  // Paid top-ups still not confirmed after a retry.
  const [waiting, setWaiting] = useState([]);
  // One payment at a time.
  const payingRef = useRef(false);
  const { refresh: refreshReminders } = useNotifications();

  const [balanceQuery, offersQuery, transactionsQuery] = useQueries({
    queries: [
      {
        queryKey: queryKeys.wallet(memberId, 'balance'),
        // Checked to be this member's INR wallet, or counted as failed.
        queryFn: async () => {
          const wallet = walletBalance(await getWallet(), memberId);
          if (!wallet) {
            throw new Error(MESSAGES.balance);
          }
          return wallet.balance;
        },
      },
      {
        queryKey: queryKeys.wallet(memberId, 'offers'),
        queryFn: getWalletOffers,
      },
      {
        queryKey: queryKeys.wallet(memberId, 'transactions'),
        queryFn: async () => {
          const list = (await getWalletTransactions())?.transactions;
          if (!Array.isArray(list)) {
            throw new Error(MESSAGES.transactions);
          }
          return list;
        },
      },
    ],
  });
  const queries = {
    balance: balanceQuery,
    offers: offersQuery,
    transactions: transactionsQuery,
  };
  const balance = balanceQuery.data ?? null;
  const offers = offersQuery.data ?? [];
  const transactions = transactionsQuery.data ?? [];
  const errors = Object.fromEntries(
    SECTIONS.filter(section => queries[section].isError).map(section => [
      section,
      MESSAGES[section],
    ]),
  );
  const refetchAll = () =>
    Promise.all(SECTIONS.map(section => queries[section].refetch()));
  useRefetchOnFocus(refetchAll);

  // The new balance and transaction here, and the balance in the header menu.
  const showCredit = () => {
    refetchAll();
    refreshReminders();
  };

  const retryWaiting = async () => {
    if (memberId == null || payingRef.current) {
      return;
    }
    const result = await retryPendingTopUps(memberId);
    setWaiting(result.waiting);
    if (result.confirmed.length) {
      showCredit();
    }
  };
  const retryRef = useRef(retryWaiting);
  retryRef.current = retryWaiting;
  useEffect(() => {
    retryRef.current();
  }, [memberId]);

  // Returns an error message for the sheet, or '' once it has closed.
  const addMoney = async amount => {
    if (payingRef.current) {
      return '';
    }
    payingRef.current = true;
    try {
      let order;
      try {
        order = await createTopUpOrder(amount);
      } catch (error) {
        return (
          error?.fieldErrors?.amount?.[0] ||
          error?.message ||
          'Unable to start the payment. Please try again.'
        );
      }
      setAddOpen(false);
      // Analytics: amounts in rupees, never payment or member details.
      const money = { currency: 'INR', value: Number(amount) || 0 };
      logEvent('wallet_topup_start', money);
      let payment;
      try {
        payment = await openCheckout({
          ...order,
          description: 'Add money to wallet',
          member: user,
        });
      } catch (error) {
        logEvent('wallet_topup_failed', {
          ...money,
          reason: error.cancelled ? 'cancelled' : 'failed',
        });
        Alert.alert(
          error.cancelled ? 'Payment cancelled' : 'Payment failed',
          error.cancelled ? 'No money was added.' : error.message,
        );
        return '';
      }
      setConfirming(true);
      let confirmed = false;
      try {
        await confirmTopUp(memberId, { ...payment, amount });
        confirmed = true;
      } catch {
        // Told below; tried again when the screen opens.
      }
      setConfirming(false);
      if (confirmed) {
        logEvent('purchase', { ...money, type: 'wallet' });
        Alert.alert(
          'Money added',
          `${formatMoney(amount)} has been added to your wallet.`,
        );
        showCredit();
      } else {
        logEvent('wallet_topup_failed', { ...money, reason: 'unconfirmed' });
        setWaiting(list => [...list, { ...payment, amount }]);
        Alert.alert('Payment not confirmed yet', UNCONFIRMED);
      }
      return '';
    } finally {
      payingRef.current = false;
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refetchAll(), retryWaiting()]);
    } finally {
      setRefreshing(false);
    }
  };

  // The full-screen spinner only until all three have first answered.
  if (SECTIONS.some(section => queries[section].isPending)) {
    return (
      <Screen edges={['left', 'right', 'bottom']} style={styles.center}>
        <TopiLoader message="Loading wallet..." />
      </Screen>
    );
  }

  const retry = section =>
    errors[section] ? (
      <View style={styles.errorRow} accessibilityLiveRegion="polite">
        <Text style={styles.error}>{errors[section]}</Text>
        <Pressable
          onPress={() => queries[section].refetch()}
          disabled={queries[section].isFetching}
          style={styles.retry}
          accessibilityRole="button"
          accessibilityLabel={`Retry: ${errors[section]}`}
        >
          <Text style={styles.link}>Retry</Text>
        </Pressable>
      </View>
    ) : null;

  const header = (
    <>
      <Text style={styles.title} accessibilityRole="header">
        My Wallet
      </Text>
      <Text style={styles.muted}>
        Your wallet balance and transaction history.
      </Text>

      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Available Balance</Text>
        <Text style={styles.balance}>{formatMoney(balance)}</Text>
        <Text style={styles.balanceLabel}>INR</Text>
        <AppButton
          title="Add Money"
          icon={Plus}
          variant="secondary"
          size="small"
          onPress={() => setAddOpen(true)}
          style={styles.addButton}
        />
      </View>
      {retry('balance')}
      {waiting.map(payment => (
        <View
          key={payment.paymentId}
          style={styles.waiting}
          accessibilityLiveRegion="polite"
        >
          <Text style={styles.cardTitle}>
            {`${formatMoney(payment.amount)} waiting to be confirmed`}
          </Text>
          <Text style={styles.muted}>{UNCONFIRMED}</Text>
          <Text style={styles.caption} selectable>
            {`Payment ID ${payment.paymentId}`}
          </Text>
        </View>
      ))}

      <Text style={styles.sectionTitle}>Wallet Offers</Text>
      {retry('offers')}
      {!errors.offers && !offers.length ? (
        <Text style={styles.muted}>No wallet offers available right now.</Text>
      ) : null}
      {offers.map((offer, index) => {
        const view = offerView(offer, index);
        return (
          <View key={view.key} style={styles.card}>
            <View style={styles.offerTop}>
              <DuotoneIcon icon={Gift} size={24} />
              <View style={styles.fill}>
                <Text style={styles.cardTitle}>{view.title}</Text>
                {view.description ? (
                  <Text style={styles.muted}>{view.description}</Text>
                ) : null}
              </View>
            </View>
            <View style={styles.divider} />
            {view.rows.map(([label, value]) => (
              <View key={label} style={styles.offerRow}>
                <Text style={styles.muted}>{label}</Text>
                <Text style={styles.value}>{value}</Text>
              </View>
            ))}
            <AppButton
              title="Buy"
              icon={ShoppingBag}
              size="small"
              onPress={() =>
                Alert.alert(
                  'Buy wallet offer',
                  `You selected ${view.title}. Buying wallet offers is not available in the app yet.`,
                )
              }
              style={styles.buyButton}
            />
          </View>
        );
      })}

      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, styles.fill]}>
          Wallet Transactions
        </Text>
        <Text style={styles.muted}>{`${transactions.length} Entries`}</Text>
      </View>
      {retry('transactions')}
    </>
  );

  return (
    <Screen edges={['left', 'right', 'bottom']} style={styles.screen}>
      <FlatList
        data={transactions}
        keyExtractor={(item, index) => transactionView(item, index).key}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={header}
        ListEmptyComponent={
          !errors.transactions ? (
            <Text style={[styles.muted, styles.empty]}>
              No wallet transactions found.
            </Text>
          ) : null
        }
        renderItem={({ item, index }) => (
          <TransactionRow view={transactionView(item, index)} />
        )}
      />
      <AddMoneySheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onPay={addMoney}
      />
      <ConfirmingPayment visible={confirming} />
    </Screen>
  );
}

function TransactionRow({ view }) {
  const Icon = view.credit ? ArrowDownLeft : ArrowUpRight;
  const tone = view.credit ? colors.success : colors.error;
  return (
    <View style={styles.transaction}>
      <View style={styles.transactionIcon}>
        <Icon size={20} color={tone} />
      </View>
      <View style={styles.fill}>
        <Text style={styles.cardTitle}>{view.title}</Text>
        <Text style={styles.caption}>{view.date}</Text>
        {view.addedBy ? (
          <Text style={styles.caption}>{view.addedBy}</Text>
        ) : null}
      </View>
      <View style={styles.transactionAmount}>
        <Text style={[styles.value, { color: tone }]}>{view.amount}</Text>
        <Text style={styles.caption}>{view.balance}</Text>
      </View>
    </View>
  );
}

// The Add Money sheet: amount field and quick amounts. onPay(amount) makes
// the order and closes the sheet, or resolves with a message shown under the
// field. The X, a tap outside the dialog and the phone's back button close
// it, except while the order is being made.
function AddMoneySheet({ visible, onClose, onPay }) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);
  // Set at once, so a second tap before the button redraws does nothing.
  const lock = useRef(false);

  const change = value => {
    setAmount(value);
    setError('');
  };
  const close = () => {
    if (!starting) {
      onClose();
    }
  };
  const pay = async () => {
    if (lock.current) {
      return;
    }
    const parsed = parseTopUp(amount);
    if (parsed.error) {
      setError(parsed.error);
      return;
    }
    lock.current = true;
    setError('');
    setStarting(true);
    try {
      setError(await onPay(parsed.amount));
    } finally {
      lock.current = false;
      setStarting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}
      onShow={() => change('')}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close Add Money"
        />
        <View style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.dialogHeader}>
            <Text style={styles.dialogTitle} accessibilityRole="header">
              Add Money
            </Text>
            <Pressable
              onPress={close}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <X size={24} color={ICON_ROLES.close} />
            </Pressable>
          </View>
          <AppTextInput
            label="Enter amount"
            placeholder="Enter amount"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={change}
            editable={!starting}
            error={error}
          />
          <AppChipGroup
            value={amount}
            onChange={change}
            options={ADD_AMOUNTS.map(value => ({
              value: String(value),
              label: formatMoney(value).replace('.00', ''),
            }))}
          />
          <AppButton
            title="Add Money"
            icon={Plus}
            size="small"
            loading={starting}
            onPress={pay}
          />
        </View>
      </View>
    </Modal>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.md },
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
  error: { ...typography.body, color: colors.error, flex: 1 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  retry: { minHeight: 44, justifyContent: 'center' },
  balanceCard: {
    gap: spacing.xs,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    ...shadows.card,
  },
  balanceLabel: { ...typography.label, color: colors.textSecondary },
  balance: { ...typography.title, color: colors.heading },
  addButton: { marginTop: spacing.md },
  waiting: {
    gap: spacing.xs,
    marginBottom: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
  },
  sectionTitle: {
    ...typography.heading,
    color: colors.heading,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  card: {
    gap: spacing.sm,
    marginTop: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  offerTop: { flexDirection: 'row', gap: spacing.md },
  cardTitle: { ...typography.label, color: colors.heading },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  offerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  buyButton: { marginTop: spacing.sm },
  transaction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  transactionIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceSoft,
  },
  transactionAmount: { alignItems: 'flex-end' },
  empty: { textAlign: 'center', marginTop: spacing.lg },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.scrim,
  },
  dialog: {
    gap: spacing.md,
    padding: spacing.xl,
    paddingTop: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  dialogHeader: { flexDirection: 'row', alignItems: 'center' },
  dialogTitle: { ...typography.heading, color: colors.heading, flex: 1 },
  // 48 dp to tap; the margin lines the X up with the fields' right edge.
  close: {
    width: 48,
    height: 48,
    marginRight: -spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
