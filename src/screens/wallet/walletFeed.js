// Display helpers for the Wallet screen. Pure, unit-tested.

// Quick amounts offered in the Add Money sheet (₹).
export const ADD_AMOUNTS = [100, 200, 500, 1000];

// What the API accepts for one top-up (₹).
export const MIN_TOP_UP = 1;
export const MAX_TOP_UP = 100000;

// The amount typed → {amount} (a number) or {error} (shown under the field).
export function parseTopUp(text) {
  const value = String(text ?? '').trim();
  if (!value) {
    return { error: 'Enter an amount.' };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    return { error: 'Enter a valid amount, with up to 2 decimals.' };
  }
  const amount = Number(value);
  if (amount < MIN_TOP_UP || amount > MAX_TOP_UP) {
    return { error: 'Enter an amount from ₹1 to ₹1,00,000.' };
  }
  return { amount };
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function toNumber(value) {
  if (value === null || value === undefined || String(value).trim() === '') {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

// Indian digit grouping (1,23,456) done by hand: the result must not depend
// on the phone's Intl support.
function groupIndian(digits) {
  if (digits.length <= 3) {
    return digits;
  }
  const last = digits.slice(-3);
  const rest = digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last}`;
}

// '₹1,23,456.50', or '—' when the value is missing or not a number.
export function formatMoney(value) {
  const number = toNumber(value);
  if (number === null) {
    return '—';
  }
  const [whole, paise] = Math.abs(number).toFixed(2).split('.');
  return `${number < 0 ? '-' : ''}₹${groupIndian(whole)}.${paise}`;
}

// 'YYYY-MM-DD HH:mm:ss' → '12 Dec 2026, 3:04 PM'; anything else unchanged,
// and a missing date → 'Date unavailable'.
export function formatDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(
    String(value ?? ''),
  );
  if (!match) {
    return value ? String(value) : 'Date unavailable';
  }
  const [, year, month, day, hour, minute] = match;
  const hours = Number(hour);
  const shown = hours % 12 === 0 ? 12 : hours % 12;
  return `${Number(day)} ${
    MONTHS[Number(month) - 1]
  } ${year}, ${shown}:${minute} ${hours < 12 ? 'AM' : 'PM'}`;
}

// One row of the transaction list. The same wallet record can be both a
// credit and a debit (same id), so the key includes the type and position.
export function transactionView(item, index) {
  const credit = item?.type === 'credit';
  return {
    key: `${item?.id ?? 'tx'}-${item?.type}-${index}`,
    credit,
    title: credit ? 'Money Added' : 'Wallet Deduction',
    date: formatDate(item?.date),
    addedBy: item?.added_by ? String(item.added_by) : '',
    amount: `${credit ? '+' : '-'}${formatMoney(item?.amount)}`,
    balance: `Bal: ${formatMoney(item?.balance)}`,
  };
}

// One offer card: title (or 'Wallet Offer n'), description and its three
// detail rows; missing numbers show as '—'.
export function offerView(offer, index) {
  const bonus = toNumber(offer?.add_on_percentage);
  const title =
    String(offer?.title || '').trim() || `Wallet Offer ${index + 1}`;
  return {
    key: String(offer?.id ?? index),
    title,
    description: String(offer?.description || '').trim(),
    rows: [
      ['Recharge Amount', formatMoney(offer?.amount)],
      ['Bonus', bonus === null ? '—' : `${bonus}%`],
      ['Final Wallet Value', formatMoney(offer?.final_amount)],
    ],
  };
}
