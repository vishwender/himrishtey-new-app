import { buildReminders, walletBalance } from '../src/services/reminders';

test('low wallet below ₹10', () => {
  expect(buildReminders({ balance: 9.5 }, null)).toEqual([
    {
      id: 'low-wallet',
      title: 'Your wallet balance is low',
      message:
        'Your balance is ₹9.50. Add money to keep using wallet services.',
      route: 'Wallet',
      icon: 'wallet',
    },
  ]);
  expect(buildReminders({ balance: 10 }, null)).toEqual([]);
  expect(buildReminders(null, null)).toEqual([]);
});

test('membership expiring within 7 days', () => {
  const member = (days, expiry = '2026-12-15') => ({
    membership_days_remaining: days,
    membership_expires_on: expiry,
  });
  expect(buildReminders(null, member(3))).toEqual([
    {
      id: 'membership-2026-12-15',
      title: 'Your membership expires soon',
      message:
        'Your membership expires in 3 days. Renew to keep your benefits.',
      route: 'Membership',
      icon: 'calendarClock',
    },
  ]);
  expect(buildReminders(null, member(1))[0].message).toContain('in 1 day.');
  expect(buildReminders(null, member(0))[0].title).toBe(
    'Your membership expires today',
  );
  expect(buildReminders(null, member(8))).toEqual([]);
  expect(buildReminders(null, member(-1))).toEqual([]);
  expect(buildReminders(null, member(2, null))).toEqual([]);
});

test('walletBalance accepts only this member’s INR balance', () => {
  expect(
    walletBalance({ member_id: 1, balance: '4.25', currency: 'INR' }, 1),
  ).toEqual({
    balance: 4.25,
  });
  expect(
    walletBalance({ member_id: 2, balance: 4, currency: 'INR' }, 1),
  ).toBeNull();
  expect(
    walletBalance({ member_id: 1, balance: '', currency: 'INR' }, 1),
  ).toBeNull();
  expect(
    walletBalance({ member_id: 1, balance: 4, currency: 'USD' }, 1),
  ).toBeNull();
});
