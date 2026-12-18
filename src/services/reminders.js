// Reminders shown under the Discover bell. The API has no notifications
// feed: these are built in the app from the wallet balance and the
// membership expiry on the member's profile. Pure, unit-tested.

export const LOW_WALLET_BALANCE = 10; // ₹
export const MEMBERSHIP_WARNING_DAYS = 7;

// wallet: {balance: number} or null; member: the profile (`user`) or null.
// Returns [{id, title, message, route}]; `route` is the screen tapping the
// reminder opens. Ids are stable for the same situation, so
// read state survives a recheck (the membership one changes with the date).
export function buildReminders(wallet, member) {
  const reminders = [];
  if (
    wallet &&
    Number.isFinite(wallet.balance) &&
    wallet.balance < LOW_WALLET_BALANCE
  ) {
    reminders.push({
      id: 'low-wallet',
      title: 'Your wallet balance is low',
      message: `Your balance is ₹${wallet.balance.toFixed(
        2,
      )}. Add money to keep using wallet services.`,
      route: 'Wallet',
      // Icon names; NotificationsPanel maps them to lucide icons.
      icon: 'wallet',
    });
  }
  const days = member?.membership_days_remaining;
  const expiry = member?.membership_expires_on;
  if (
    Number.isInteger(days) &&
    days >= 0 &&
    days <= MEMBERSHIP_WARNING_DAYS &&
    typeof expiry === 'string' &&
    expiry
  ) {
    reminders.push({
      id: `membership-${expiry}`,
      title:
        days === 0
          ? 'Your membership expires today'
          : 'Your membership expires soon',
      message:
        days === 0
          ? 'Renew your membership to keep your benefits.'
          : `Your membership expires in ${days} ${
              days === 1 ? 'day' : 'days'
            }. Renew to keep your benefits.`,
      route: 'Membership',
      icon: 'calendarClock',
    });
  }
  return reminders;
}

// {balance} from a wallet response for this member, or null if it does not
// look right (other member, missing or non-numeric balance, not INR).
export function walletBalance(data, memberId) {
  const balance = data?.balance;
  if (
    String(data?.member_id) !== String(memberId) ||
    balance === null ||
    balance === undefined ||
    String(balance).trim() === '' ||
    !Number.isFinite(Number(balance)) ||
    data.currency !== 'INR'
  ) {
    return null;
  }
  return { balance: Number(balance) };
}
