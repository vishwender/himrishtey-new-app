import React, { useState } from 'react';
import {
  ActivityIndicator,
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

import {
  getWallet,
  getWalletOffers,
  getWalletTransactions,
} from '../../api/walletApi';
import AppButton from '../../components/AppButton';
import AppChipGroup from '../../components/AppChipGroup';
import AppTextInput from '../../components/AppTextInput';
import Screen from '../../components/Screen';
import { useAuth } from '../../context/AuthContext';
import useRefetchOnFocus from '../../hooks/useRefetchOnFocus';
import { queryKeys } from '../../query/keys';
import { walletBalance } from '../../services/reminders';
import {
  colors,
  ICON_ROLES,
  iconColor,
  radius,
  shadows,
  spacing,
  typography,
} from '../../theme';
import {
  ADD_AMOUNTS,
  formatMoney,
  offerView,
  transactionView,
} from './walletFeed';

const SECTIONS = ['balance', 'offers', 'transactions'];
const MESSAGES = {
  balance: 'Unable to load your wallet balance.',
  offers: 'Unable to load wallet offers.',
  transactions: 'Unable to load wallet transactions.',
};
const PAYMENTS_OFF = 'Adding money is not available in the app yet.';

// "My Wallet" (signed-in stack, opened from the header's photo menu, the
// low-balance reminder and ContactDetails): balance with Add Money, wallet
// offers, and the transaction list. The three calls are cached queries,
// shown at once when the screen opens again and refreshed each time it is
// shown and on pull to refresh, each on its own: a failed one shows its own
// message and Retry, and keeps what it loaded last.
//
// Payments are not built (no Razorpay yet): Add Money opens the amount
// sheet with its button disabled, and an offer's Buy says it is not
// available, as in the old app.
export default function WalletScreen() {
  const { user } = useAuth();
  const memberId = user?.id;
  const [refreshing, setRefreshing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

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

  const refresh = async () => {
    setRefreshing(true);
    try {
      await refetchAll();
    } finally {
      setRefreshing(false);
    }
  };

  // The full-screen spinner only until all three have first answered.
  if (SECTIONS.some(section => queries[section].isPending)) {
    return (
      <Screen edges={['left', 'right', 'bottom']} style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.muted}>Loading wallet...</Text>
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
              <Gift size={24} color={iconColor(Gift)} />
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
      <AddMoneySheet visible={addOpen} onClose={() => setAddOpen(false)} />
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

// The old app's Add Money sheet: amount field and quick amounts. Paying is
// not built yet, so the button stays disabled with a note. The X, a tap
// outside the dialog and the phone's back button close it.
function AddMoneySheet({ visible, onClose }) {
  const [amount, setAmount] = useState('');
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onShow={() => setAmount('')}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close Add Money"
        />
        <View style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.dialogHeader}>
            <Text style={styles.dialogTitle} accessibilityRole="header">
              Add Money
            </Text>
            <Pressable
              onPress={onClose}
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
            onChangeText={setAmount}
          />
          <AppChipGroup
            value={amount}
            onChange={setAmount}
            options={ADD_AMOUNTS.map(value => ({
              value: String(value),
              label: formatMoney(value).replace('.00', ''),
            }))}
          />
          <Text style={styles.muted}>{PAYMENTS_OFF}</Text>
          <AppButton
            title="Add Money"
            icon={Plus}
            size="small"
            disabled
            onPress={() => {}}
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
