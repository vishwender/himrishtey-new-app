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
// the status comes from the expiry alone: Active until the end of the
// expiry day (0 days remaining), then Inactive; Unavailable when the profile
// lacks the dates. `remaining` is the Days remaining value, and `notice`
// warns when 7 days or fewer are left (null otherwise).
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
  let notice = null;
  if (known && days < 0) {
    status = 'Inactive';
    remaining = 'Expired';
  } else if (known && days === 0) {
    status = 'Active';
    remaining = 'Last day';
    notice = 'Membership expires today.';
  } else if (known) {
    const count = `${days} ${days === 1 ? 'day' : 'days'}`;
    status = 'Active';
    remaining = count;
    notice = days <= 7 ? `Membership expires in ${count}.` : null;
  }
  const name =
    typeof member.plan_name === 'string'
      ? membershipName(member.plan_name)
      : '';
  return {
    hasPlan: true,
    name: name || 'Plan details unavailable',
    status,
    activation: membershipDate(member.plan_activation_date),
    expiry,
    remaining,
    notice,
  };
}

// A recent purchase: plan name, amount ('₹1,999', '—' when missing) and
// activation date.
export function purchaseView(purchase) {
  const paise = Number(purchase?.amount_in_paise);
  return {
    name: membershipName(purchase?.plan_name) || 'Membership plan',
    amount:
      purchase?.amount_in_paise != null && Number.isFinite(paise)
        ? rupees(paise / 100)
        : '—',
    activated: membershipDate(purchase?.activated_on),
  };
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
  const paise = Math.round(Number(plan?.final_cost) * 100);
  return {
    key: String(plan?.id),
    id: plan?.id,
    // What Buy pays, or null when it cannot be bought (free, or no price).
    amountInPaise: paise >= 100 ? paise : null,
    name: membershipName(plan?.plan_name) || 'Membership plan',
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
      ['Contact views', count(plan?.view_contact)],
      ['Profile views', count(plan?.view_profile)],
    ],
  };
}

// A membership type's services (`plan_guide`), stored as one line with '_'
// between items: one entry per item, trimmed, without a trailing full stop,
// empty items and repeats (ignoring case) dropped. Commas are part of the
// stored items, so the text is split on '_' only.
export function planServices(guide) {
  if (typeof guide !== 'string') {
    return [];
  }
  const seen = new Set();
  return guide
    .split('_')
    .map(item => item.trim().replace(/\.+$/, '').trim())
    .filter(item => {
      const key = item.toLowerCase();
      if (!item || seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
}

// A membership type's terms (`terms_and_conditions`, one paragraph) as
// sentences: split after a full stop followed by a space, and at line
// breaks ('etc.)' stays whole), each starting with a capital letter.
// 'None' (how Free Membership stores no terms) gives no sentences.
export function termsPoints(terms) {
  if (typeof terms !== 'string' || /^\s*none\.?\s*$/i.test(terms)) {
    return [];
  }
  return terms
    .split(/(?<=\.)\s+|\s*\n\s*/)
    .map(item => item.trim())
    .filter(Boolean)
    .map(item => item.charAt(0).toUpperCase() + item.slice(1));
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

// Membership types in tier order: Free, Normal, Premium, Premium Plus. The
// API sends them by database id (Normal, Premium, Free, Premium Plus) and
// has no order field, so the tier comes from the name ("Plus" is checked
// before "Premium"). Any other type follows, in the API's order.
export function membershipTier(name) {
  const text = String(name ?? '').toLowerCase();
  if (text.includes('free')) {
    return 0;
  }
  if (text.includes('normal')) {
    return 1;
  }
  if (text.includes('plus') || text.includes('+')) {
    return 3;
  }
  if (text.includes('premium')) {
    return 2;
  }
  return 4;
}

export function sortMembershipTypes(types) {
  return (Array.isArray(types) ? types : [])
    .map((type, index) => ({ type, index, tier: membershipTier(type?.name) }))
    .sort((a, b) => a.tier - b.tier || a.index - b.index)
    .map(item => item.type);
}

// How a membership name is shown in the app: the admin's "Premium Plus"
// and the plan stored on members as "Premium+" both read "Premium +
// Membership" here only (the website keeps the stored names). Any other name is shown as stored, trimmed.
const DISPLAY_NAMES = {
  'premium plus': 'Premium + Membership',
  'premium+': 'Premium + Membership',
  'premium +': 'Premium + Membership',
};

export function membershipName(name) {
  const text = String(name ?? '').trim();
  return DISPLAY_NAMES[text.toLowerCase().replace(/\s+/g, ' ')] || text;
}

// A membership's name without a trailing "Membership", for narrow places
// such as Compare Plans' column headings: "Free", "Premium +".
export function shortMembershipName(name) {
  const text = membershipName(name);
  return text.replace(/\s*membership$/i, '') || text;
}

// Compare Plans' table: one column per membership type (in tier order) and
// one row per service any type lists in its `plan_guide` (split by
// planServices), in the order the services first appear. Services worded
// the same apart from case, spaces and a final full stop share a row; the
// first wording is shown. `included[i]` says whether column i lists it: a
// cross only means that type's text does not mention the service.
export function compareRows(types) {
  const list = sortMembershipTypes(types);
  const columns = list.map(type => ({
    id: type?.id,
    name: membershipName(type?.name),
    shortName: shortMembershipName(type?.name),
  }));
  const rows = [];
  const byKey = new Map();
  list.forEach((type, column) => {
    planServices(type?.plan_guide).forEach(service => {
      const label = service.replace(/\s+/g, ' ');
      const key = label.toLowerCase();
      let row = byKey.get(key);
      if (!row) {
        row = { key, label, included: list.map(() => false) };
        byKey.set(key, row);
        rows.push(row);
      }
      row.included[column] = true;
    });
  });
  return { columns, rows };
}

// A plan's name inside a sentence, always followed by "membership" once:
// "Gold 90 membership", "Premium + membership".
export function membershipPhrase(name) {
  const text = membershipName(name).replace(/\s*membership$/i, '');
  return text ? `${text} membership` : 'new membership';
}
