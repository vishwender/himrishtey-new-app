// Display helpers for the Membership screens. Pure, unit-tested.
import { formatMoney } from '../wallet/walletFeed';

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

// 'YYYY-MM-DD…' → '5 Dec 2026'; anything else (or an impossible date such
// as 2026-02-30) → 'Unavailable'.
export function membershipDate(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}(?:$|[T ])/.test(value)
  ) {
    return 'Unavailable';
  }
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return 'Unavailable';
  }
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

// Whole rupees without '.00' (₹1,999), paise when there are any (₹1,999.50).
export function rupees(value) {
  const text = formatMoney(value);
  return text.endsWith('.00') ? text.slice(0, -3) : text;
}

// The member's current plan from the profile (`plan_id`, `plan_name`,
// `plan_activation_date`, `membership_expires_on`,
// `membership_days_remaining`). hasPlan: true, false (plan_id 0 or null) or
// null (the profile does not say). The profile does not send `active`, so
// the status comes from the expiry alone.
export function currentMembership(member) {
  const id = member?.plan_id;
  if (
    id === undefined ||
    id === '' ||
    (id !== null && (!Number.isSafeInteger(Number(id)) || Number(id) < 0))
  ) {
    return { hasPlan: null };
  }
  if (id === null || Number(id) === 0) {
    return { hasPlan: false };
  }
  const expiry = membershipDate(member.membership_expires_on);
  const days = Number.isSafeInteger(member.membership_days_remaining)
    ? member.membership_days_remaining
    : null;
  const known = expiry !== 'Unavailable' && days !== null;
  let status = 'Unavailable';
  let remaining = 'Unavailable';
  if (known && days < 0) {
    status = 'Expired';
    remaining = 'Expired';
  } else if (known && days === 0) {
    status = 'Expires today';
    remaining = 'Expires today';
  } else if (known) {
    status = 'Active';
    remaining = `${days} ${days === 1 ? 'day' : 'days'}`;
  }
  const name =
    typeof member.plan_name === 'string' ? member.plan_name.trim() : '';
  return {
    hasPlan: true,
    name: name || 'Plan details unavailable',
    status,
    activation: membershipDate(member.plan_activation_date),
    expiry,
    remaining,
  };
}

// '₹1,999 · Activated 5 Dec 2026' for a recent purchase.
export function purchaseLine(purchase) {
  const paise = Number(purchase?.amount_in_paise);
  const amount = Number.isFinite(paise) ? rupees(paise / 100) : '—';
  return `${amount} · Activated ${membershipDate(purchase?.activated_on)}`;
}

// One plan card: price, discount ('20% OFF' and the regular price, only
// when discounted) and the detail rows.
export function planView(plan) {
  const discount = Number(plan?.discount_percentage);
  const discounted = Number.isFinite(discount) && discount > 0;
  const count = value =>
    Number.isFinite(Number(value)) && value !== null && value !== ''
      ? String(value)
      : '—';
  return {
    key: String(plan?.id),
    name: String(plan?.plan_name || '').trim() || 'Membership plan',
    price: rupees(plan?.final_cost),
    discount: discounted ? `${discount}% OFF` : '',
    regularPrice: discounted ? `Regular price: ${rupees(plan?.plan_cost)}` : '',
    rows: [
      [
        'Duration',
        Number.isFinite(Number(plan?.duration_days)) &&
        plan?.duration_days !== null
          ? `${plan.duration_days} days`
          : '—',
      ],
      ['Contact Views', count(plan?.view_contact)],
      ['Profile Views', count(plan?.view_profile)],
    ],
  };
}

// The wait after a refused callback request (429 `retry_after`, seconds),
// in whole minutes, or '' when the API did not say.
export function callbackWaitMessage(retryAfter) {
  const seconds = Number(retryAfter);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '';
  }
  const minutes = Math.ceil(seconds / 60);
  return `You can request another callback in ${minutes} ${
    minutes === 1 ? 'minute' : 'minutes'
  }.`;
}
