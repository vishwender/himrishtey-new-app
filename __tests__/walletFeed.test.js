import {
  formatDate,
  formatMoney,
  offerView,
  transactionView,
} from '../src/screens/wallet/walletFeed';

test('formats rupees with Indian grouping and two decimals', () => {
  expect(formatMoney(0)).toBe('₹0.00');
  expect(formatMoney('4.5')).toBe('₹4.50');
  expect(formatMoney(999)).toBe('₹999.00');
  expect(formatMoney(1000)).toBe('₹1,000.00');
  expect(formatMoney(123456.789)).toBe('₹1,23,456.79');
  expect(formatMoney(12345678)).toBe('₹1,23,45,678.00');
  expect(formatMoney(-50)).toBe('-₹50.00');
});

test('shows a dash for missing or non-numeric money', () => {
  expect(formatMoney(null)).toBe('—');
  expect(formatMoney(undefined)).toBe('—');
  expect(formatMoney('')).toBe('—');
  expect(formatMoney('abc')).toBe('—');
});

test('formats API dates and keeps anything else', () => {
  expect(formatDate('2026-12-05 15:04:09')).toBe('5 Dec 2026, 3:04 PM');
  expect(formatDate('2026-01-31 00:30:00')).toBe('31 Jan 2026, 12:30 AM');
  expect(formatDate('2026-06-01 12:00:00')).toBe('1 Jun 2026, 12:00 PM');
  expect(formatDate(null)).toBe('Date unavailable');
  expect(formatDate('yesterday')).toBe('yesterday');
});

test('a transaction row shows sign, title, balance and a unique key', () => {
  const credit = {
    id: 3,
    type: 'credit',
    amount: 500,
    balance: 504,
    added_by: 'Admin',
    date: null,
  };
  const debit = { ...credit, type: 'debit', amount: '10', added_by: null };
  expect(transactionView(credit, 0)).toEqual({
    key: '3-credit-0',
    credit: true,
    title: 'Money Added',
    date: 'Date unavailable',
    addedBy: 'Admin',
    amount: '+₹500.00',
    balance: 'Bal: ₹504.00',
  });
  const row = transactionView(debit, 1);
  expect(row.key).toBe('3-debit-1');
  expect(row.title).toBe('Wallet Deduction');
  expect(row.amount).toBe('-₹10.00');
  expect(row.addedBy).toBe('');
});

test('an offer card has its rows, with fallbacks for missing values', () => {
  expect(
    offerView(
      {
        id: 2,
        title: 'Gold',
        description: ' Extra ',
        amount: '1000',
        add_on_percentage: '10',
        final_amount: 1100,
      },
      0,
    ),
  ).toEqual({
    key: '2',
    title: 'Gold',
    description: 'Extra',
    rows: [
      ['Recharge Amount', '₹1,000.00'],
      ['Bonus', '10%'],
      ['Final Wallet Value', '₹1,100.00'],
    ],
  });
  const bare = offerView({}, 1);
  expect(bare.title).toBe('Wallet Offer 2');
  expect(bare.rows.map(([, value]) => value)).toEqual(['—', '—', '—']);
});
