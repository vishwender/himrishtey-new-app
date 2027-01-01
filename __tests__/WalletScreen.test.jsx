import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RazorpayCheckout from 'react-native-razorpay';

import {
  createTopUpOrder,
  getWallet,
  getWalletOffers,
  getWalletTransactions,
  verifyTopUp,
} from '../src/api/walletApi';
import ConfirmingPayment from '../src/components/ConfirmingPayment';
import WalletScreen from '../src/screens/wallet/WalletScreen';
import createTestQueryClient from '../jest/queryClient';

jest.mock('../src/api/walletApi', () => ({
  createTopUpOrder: jest.fn(),
  verifyTopUp: jest.fn(),
  getWallet: jest.fn(),
  getWalletOffers: jest.fn(),
  getWalletTransactions: jest.fn(),
}));
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, full_name: 'Me', profile_id: 'HR1' } }),
}));
// The latest focus effect, so a test can show the screen again.
let mockFocusEffect;
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    // Runs like a mount effect: the screen counts as focused once.
    useFocusEffect: effect => {
      mockFocusEffect = effect;
      useEffect(effect, [effect]);
    },
  };
});

const { act } = ReactTestRenderer;

const offer = {
  id: 9,
  title: 'Gold Recharge',
  description: 'Get 10% extra',
  amount: '1000',
  add_on_percentage: '10',
  final_amount: '1100',
};
const transactions = [
  {
    id: 5,
    type: 'credit',
    amount: 500,
    balance: 1250.5,
    added_by: 'Admin',
    date: '2026-12-05 15:04:09',
  },
  {
    id: 4,
    type: 'debit',
    amount: 10,
    balance: 750.5,
    added_by: null,
    date: null,
  },
];

const paid = {
  razorpay_payment_id: 'pay_1',
  razorpay_order_id: 'order_1',
  razorpay_signature: 'sig',
};
const PENDING_KEY = 'pendingTopUps:1';

let mounted;
beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  createTopUpOrder.mockResolvedValue({
    orderId: 'order_1',
    amountInPaise: 50000,
    key: 'rzp_test_x',
  });
  verifyTopUp.mockResolvedValue({ wallet_balance: 1750.5, amount_added: 500 });
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  getWallet.mockResolvedValue({
    member_id: 1,
    balance: '1250.5',
    currency: 'INR',
  });
  getWalletOffers.mockResolvedValue([offer]);
  getWalletTransactions.mockResolvedValue({
    current_balance: 1250.5,
    transactions,
  });
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

// A fresh cache per test (see ActivitiesScreens.test.jsx).
const newClient = () => createTestQueryClient();

async function render(client = newClient()) {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <SafeAreaProvider>
          <WalletScreen />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
  });
  mounted = renderer;
  const root = renderer.root;
  const texts = () =>
    root
      .findAll(n => n.type === 'Text')
      .map(n => [].concat(n.props.children).join(''))
      .join(' | ');
  const find = label =>
    root.findAll(
      n =>
        n.props.accessibilityRole === 'button' &&
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === label ||
          n.findAll(t => t.type === 'Text' && t.props.children === label)
            .length > 0),
    );
  const press = async label => {
    await act(async () => find(label)[0].props.onPress());
  };
  return { root, texts, find, press };
}

test('shows the balance, offers and transactions', async () => {
  const screen = await render();
  const text = screen.texts();

  expect(text).toContain('₹1,250.50');
  // The ₹ sign says it.
  expect(text).not.toContain('INR');
  expect(text).toContain('Gold Recharge');
  expect(text).toContain('Get 10% extra');
  expect(text).toContain('₹1,000.00');
  expect(text).toContain('10%');
  expect(text).toContain('₹1,100.00');
  expect(text).toContain('2 Entries');
  expect(text).toContain('Money Added');
  expect(text).toContain('5 Dec 2026, 3:04 PM');
  expect(text).toContain('+₹500.00');
  expect(text).toContain('Wallet Deduction');
  expect(text).toContain('-₹10.00');
  expect(text).toContain('Bal: ₹750.50');
});

test('a failed section shows its own message and keeps the others', async () => {
  getWalletOffers.mockRejectedValue({ message: 'offline' });
  const screen = await render();
  const text = screen.texts();

  expect(text).toContain('Unable to load wallet offers.');
  expect(text).not.toContain('No wallet offers available right now.');
  expect(text).toContain('₹1,250.50');
  expect(text).toContain('Money Added');

  getWalletOffers.mockResolvedValue([offer]);
  await screen.press('Retry: Unable to load wallet offers.');
  expect(screen.texts()).not.toContain('Unable to load');
  expect(screen.texts()).toContain('Gold Recharge');
});

test('a retry that fails keeps what loaded before', async () => {
  const screen = await render();

  getWallet.mockRejectedValue({ message: 'offline' });
  getWalletTransactions.mockRejectedValue({ message: 'offline' });
  await act(async () =>
    screen.root
      .find(n => typeof n.props.onRefresh === 'function')
      .props.onRefresh(),
  );
  const text = screen.texts();
  expect(text).toContain('Unable to load your wallet balance.');
  expect(text).toContain('Unable to load wallet transactions.');
  expect(text).toContain('₹1,250.50');
  expect(text).toContain('Money Added');
});

test('shown again, it refreshes all three without the spinner', async () => {
  const screen = await render();
  getWallet.mockResolvedValue({ member_id: 1, balance: 900, currency: 'INR' });

  let shown;
  act(() => {
    shown = mockFocusEffect();
  });
  // The last balance stays on screen while it reloads.
  expect(screen.texts()).toContain('₹1,250.50');
  expect(screen.texts()).not.toContain('Loading wallet...');
  await act(async () => shown);
  await act(async () => {});
  expect(getWallet).toHaveBeenCalledTimes(2);
  expect(getWalletOffers).toHaveBeenCalledTimes(2);
  expect(getWalletTransactions).toHaveBeenCalledTimes(2);
  expect(screen.texts()).toContain('₹900.00');
});

test('opened again, it shows the last wallet at once', async () => {
  const client = newClient();
  await render(client);
  act(() => mounted.unmount());

  getWallet.mockReturnValue(new Promise(() => {}));
  const screen = await render(client);
  expect(screen.texts()).toContain('₹1,250.50');
  expect(screen.texts()).not.toContain('Loading wallet...');
});

test('a wallet for another member or currency counts as failed', async () => {
  getWallet.mockResolvedValue({ member_id: 2, balance: 99, currency: 'INR' });
  const screen = await render();
  expect(screen.texts()).toContain('Unable to load your wallet balance.');
  expect(screen.texts()).not.toContain('₹99.00');
});

test('empty offers and transactions say so', async () => {
  getWalletOffers.mockResolvedValue([]);
  getWalletTransactions.mockResolvedValue({
    current_balance: 0,
    transactions: [],
  });
  const screen = await render();
  const text = screen.texts();
  expect(text).toContain('No wallet offers available right now.');
  expect(text).toContain('No wallet transactions found.');
  expect(text).toContain('0 Entries');
});

test('Buy says buying offers is not available yet', async () => {
  const screen = await render();
  await screen.press('Buy');
  expect(Alert.alert).toHaveBeenCalledWith(
    'Buy wallet offer',
    'You selected Gold Recharge. Buying wallet offers is not available in the app yet.',
  );
});

// Opens the sheet, picks ₹500 and presses its Add Money button.
const sheetOpen = screen =>
  screen.root.findAllByProps({ placeholder: 'Enter amount' }).length > 0;
async function payFiveHundred(screen) {
  await screen.press('Add Money');
  await act(async () =>
    screen.root
      .find(
        n =>
          n.props.accessibilityRole === 'radio' &&
          n.props.accessibilityLabel === '₹500',
      )
      .props.onPress(),
  );
  await act(async () => screen.find('Add Money').at(-1).props.onPress());
}

test('Add Money pays with Razorpay, confirms it and refreshes the wallet', async () => {
  RazorpayCheckout.open.mockResolvedValueOnce(paid);
  const screen = await render();
  await payFiveHundred(screen);

  expect(createTopUpOrder).toHaveBeenCalledWith(500);
  expect(RazorpayCheckout.open.mock.calls[0][0]).toMatchObject({
    key: 'rzp_test_x',
    order_id: 'order_1',
    amount: 50000,
    currency: 'INR',
    prefill: { name: 'Me' },
  });
  expect(verifyTopUp.mock.calls[0][0]).toMatchObject({
    orderId: 'order_1',
    paymentId: 'pay_1',
    signature: 'sig',
  });
  expect(Alert.alert).toHaveBeenCalledWith(
    'Money added',
    '₹500.00 has been added to your wallet.',
  );
  expect(getWallet).toHaveBeenCalledTimes(2);
  expect(sheetOpen(screen)).toBe(false);
  expect(await AsyncStorage.getItem(PENDING_KEY)).toBeNull();
});

test('covers the screen while a payment is being confirmed', async () => {
  let answer;
  RazorpayCheckout.open.mockResolvedValueOnce(paid);
  verifyTopUp.mockReturnValueOnce(
    new Promise(resolve => {
      answer = resolve;
    }),
  );
  const screen = await render();
  const covered = () => screen.root.findByType(ConfirmingPayment).props.visible;
  expect(covered()).toBe(false);
  await payFiveHundred(screen);
  expect(covered()).toBe(true);
  expect(screen.texts()).toContain('Confirming your payment...');
  expect(Alert.alert).not.toHaveBeenCalled();

  await act(async () => answer({}));
  expect(covered()).toBe(false);
  expect(Alert.alert.mock.calls.at(-1)[0]).toBe('Money added');
});

test('a cancelled payment adds nothing', async () => {
  const screen = await render();
  await payFiveHundred(screen);

  expect(verifyTopUp).not.toHaveBeenCalled();
  expect(Alert.alert).toHaveBeenCalledWith(
    'Payment cancelled',
    'No money was added.',
  );
});

test('a wrong amount or a refused order shows under the field', async () => {
  createTopUpOrder.mockRejectedValueOnce({ message: 'Unable to reach us.' });
  const screen = await render();
  await screen.press('Add Money');
  await act(async () => screen.find('Add Money').at(-1).props.onPress());
  expect(screen.texts()).toContain('Enter an amount.');
  expect(createTopUpOrder).not.toHaveBeenCalled();
  await screen.press('Close');

  await payFiveHundred(screen);
  expect(screen.texts()).toContain('Unable to reach us.');
  expect(sheetOpen(screen)).toBe(true);
  expect(RazorpayCheckout.open).not.toHaveBeenCalled();
});

test('a second tap while the order is being made does nothing', async () => {
  let answer;
  createTopUpOrder.mockReturnValueOnce(
    new Promise(resolve => {
      answer = resolve;
    }),
  );
  const screen = await render();
  await screen.press('Add Money');
  const field = screen.root.findByProps({ placeholder: 'Enter amount' });
  await act(async () => field.props.onChangeText('250'));
  const pay = screen.find('Add Money').at(-1).props.onPress;
  await act(async () => {
    pay();
    pay();
  });
  expect(createTopUpOrder).toHaveBeenCalledTimes(1);
  // Nor can the sheet be closed under it.
  await screen.press('Close');
  expect(sheetOpen(screen)).toBe(true);
  await act(async () =>
    answer({ orderId: 'order_1', amountInPaise: 25000, key: 'k' }),
  );
  expect(RazorpayCheckout.open).toHaveBeenCalledTimes(1);
});

test('a payment that cannot be confirmed is kept and tried again later', async () => {
  RazorpayCheckout.open.mockResolvedValueOnce(paid);
  verifyTopUp.mockRejectedValueOnce({ message: 'Unable to reach the server.' });
  const screen = await render();
  await payFiveHundred(screen);

  expect(Alert.alert.mock.calls.at(-1)[0]).toBe('Payment not confirmed yet');
  expect(screen.root.findByType(ConfirmingPayment).props.visible).toBe(false);
  expect(screen.texts()).toContain('₹500.00 waiting to be confirmed');
  expect(screen.texts()).toContain('Payment ID pay_1');
  expect(await AsyncStorage.getItem(PENDING_KEY)).toContain('pay_1');

  // Opened again: confirmed this time, and forgotten.
  act(() => mounted.unmount());
  const again = await render();
  expect(verifyTopUp).toHaveBeenCalledTimes(2);
  expect(again.texts()).not.toContain('waiting to be confirmed');
  expect(await AsyncStorage.getItem(PENDING_KEY)).toBeNull();
});

test('the X and a tap outside close the Add Money sheet', async () => {
  const screen = await render();
  for (const label of ['Close', 'Close Add Money']) {
    await screen.press('Add Money');
    expect(sheetOpen(screen)).toBe(true);
    await screen.press(label);
    expect(sheetOpen(screen)).toBe(false);
  }
});
