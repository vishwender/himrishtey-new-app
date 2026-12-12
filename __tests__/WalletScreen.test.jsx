import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  getWallet,
  getWalletOffers,
  getWalletTransactions,
} from '../src/api/walletApi';
import WalletScreen from '../src/screens/wallet/WalletScreen';

jest.mock('../src/api/walletApi', () => ({
  getWallet: jest.fn(),
  getWalletOffers: jest.fn(),
  getWalletTransactions: jest.fn(),
}));
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, full_name: 'Me', profile_id: 'HR1' } }),
}));
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    // Runs like a mount effect: the screen counts as focused once.
    useFocusEffect: effect => useEffect(effect, [effect]),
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

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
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

async function render() {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider>
        <WalletScreen />
      </SafeAreaProvider>,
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
    'Buy Wallet Offer',
    'You selected Gold Recharge. Buying wallet offers is not available in the app yet.',
  );
});

test('Add Money opens the amount sheet with paying turned off', async () => {
  const screen = await render();
  await screen.press('Add Money');

  expect(screen.texts()).toContain(
    'Adding money is not available in the app yet.',
  );
  await act(async () =>
    screen.root
      .find(
        n =>
          n.props.accessibilityRole === 'radio' &&
          n.props.accessibilityLabel === '₹500',
      )
      .props.onPress(),
  );
  expect(
    screen.root.findByProps({ placeholder: 'Enter amount' }).props.value,
  ).toBe('500');
  const pay = screen
    .find('Add Money')
    .filter(n => n.props.accessibilityState?.disabled);
  expect(pay).toHaveLength(1);

  await screen.press('Close');
  expect(screen.texts()).not.toContain('Adding money is not available');
});
