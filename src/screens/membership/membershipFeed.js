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

// A whole number of paise from the API, or null.
function paiseValue(value) {
  const number = Number(value);
  return value !== null &&
    value !== '' &&
    Number.isSafeInteger(number) &&
    number >= 0
    ? number
    : null;
}

const inRupees = paise => rupees(paise / 100);

// One plan card: price, discount ('20% OFF' and the regular price, only
// when discounted) and the detail rows. `price` is the breakdown the API
// sends (memberships/{id}/plans: plan_in_paise, gst_in_paise,
// platform_fee_in_paise, total_in_paise): when it adds GST or the platform
// fee, `charges` lists the plan price and each charge and `total` the
// amount payable, which Buy pays (amountInPaise). Without a breakdown (an
// API not yet updated) Buy pays the plan price and there are no charges.
export function planView(plan) {
  const discount = Number(plan?.discount_percentage);
  const discounted = Number.isFinite(discount) && discount > 0;
  const count = value =>
    Number.isFinite(Number(value)) && value !== null && value !== ''
      ? String(value)
      : '—';
  const planPaise = Math.round(Number(plan?.final_cost) * 100);
  const breakdown = plan?.price;
  const base = paiseValue(breakdown?.plan_in_paise);
  const gst = paiseValue(breakdown?.gst_in_paise) ?? 0;
  const fee = paiseValue(breakdown?.platform_fee_in_paise) ?? 0;
  const total = paiseValue(breakdown?.total_in_paise);
  const charged = base !== null && total !== null && gst + fee > 0;
  const payable = total !== null ? total : planPaise;
  const charges = charged
    ? [
        ['Plan price', inRupees(base)],
        ...(gst ? [['GST (18%)', inRupees(gst)]] : []),
        ...(fee ? [['Platform fee (2%)', inRupees(fee)]] : []),
      ]
    : [];
  return {
    key: String(plan?.id),
    id: plan?.id,
    // What Buy pays, or null when it cannot be bought (free, or no price).
    amountInPaise: payable >= 100 ? payable : null,
    name: membershipName(plan?.plan_name) || 'Membership plan',
    price: rupees(plan?.final_cost),
    discount: discounted ? `${discount}% OFF` : '',
    regularPrice: discounted ? `Regular price: ${rupees(plan?.plan_cost)}` : '',
    charges,
    total: charged ? inRupees(total) : null,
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
// only with "Premium": "GOLD+" is a Premium plan, not Premium +). Any other
// type follows, in the API's order.
export function membershipTier(name) {
  const text = String(name ?? '').toLowerCase();
  if (text.includes('free')) {
    return 0;
  }
  if (text.includes('normal')) {
    return 1;
  }
  if (text.includes('premium')) {
    return text.includes('plus') || text.includes('+') ? 3 : 2;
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

// Compare Plans' "What's included" rows, fixed in the app by the user's
// choice (2026-12-23) rather than read from each type's `plan_guide`, whose
// wording differs between types. `tiers` are membershipTier values: 0 Free,
// 1 Normal, 2 Premium, 3 Premium +.
const CONTACT_VIEWS = 'Contact Views (as per plan)';
export const COMPARE_SERVICES = [
  { label: 'Profile Registration & Display', tiers: [0, 1, 2, 3] },
  { label: 'Upload Your Photographs', tiers: [0, 1, 2, 3] },
  { label: 'Horoscope Entry', tiers: [0, 1, 2, 3] },
  { label: 'Unlimited Profile View & Search', tiers: [0, 1, 2, 3] },
  { label: CONTACT_VIEWS, tiers: [1, 2, 3] },
  { label: 'Send Unlimited Interests', tiers: [1, 2, 3] },
  {
    label: 'Profile Upgradation, Registration & Management',
    tiers: [1, 2, 3],
  },
  { label: 'Priority Customer Support', tiers: [1, 2, 3] },
  {
    label: 'Handpicked Matches According to Your Preference',
    tiers: [2, 3],
  },
  { label: 'Free 5 Kundli Milan By a Qualified Astrologer', tiers: [2, 3] },
  { label: 'Personal Relationship Manager', tiers: [2, 3] },
];

// Compare Plans' table: one column per membership type (in tier order) and
// one row per COMPARE_SERVICES entry. `included[i]` is true or false by
// column i's tier, or null for a type whose name is none of the four tiers
// (the table cannot say, so it shows a dash).
export function compareRows(types) {
  const list = sortMembershipTypes(types);
  const columns = list.map(type => ({
    id: type?.id,
    name: membershipName(type?.name),
    shortName: shortMembershipName(type?.name),
  }));
  const tiers = list.map(type => membershipTier(type?.name));
  const rows = list.length
    ? COMPARE_SERVICES.map(service => ({
        key: service.label.toLowerCase(),
        label: service.label,
        included: tiers.map(tier =>
          tier > 3 ? null : service.tiers.includes(tier),
        ),
      }))
    : [];
  return { columns, rows };
}

// A plan's length in everyday words, for Plans at a glance: whole years
// of 365 days ('1 year', '2 years'), whole months of 30 ('5 months'), more
// than a year rounded to months ('14 months' for 430), otherwise days
// ('100 days'). '—' when missing or not a positive whole number.
export function durationLabel(value) {
  const days = Number(value);
  if (
    value === null ||
    value === '' ||
    !Number.isSafeInteger(days) ||
    days <= 0
  ) {
    return '—';
  }
  const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
  if (days % 365 === 0) {
    return plural(days / 365, 'year');
  }
  if (days % 30 === 0) {
    return plural(days / 30, 'month');
  }
  if (days > 365) {
    return plural(Math.round(days / 30), 'month');
  }
  return plural(days, 'day');
}

// A plan name as shown in the table: an all-capitals word reads as a name
// ('SILVER' → 'Silver', 'GOLD+' → 'Gold+'), other words stay as stored, and
// a trailing 'Membership' is dropped ('Premium+' → 'Premium +').
function glanceName(name) {
  const text = shortMembershipName(name).replace(
    /\b[A-Z]{2,}\b/g,
    word => word.charAt(0) + word.slice(1).toLowerCase(),
  );
  return text || 'Plan';
}

// A plan's price for the table: '₹1,500', 'Free' for no charge (0, or no
// price on a Free type), '—' for a missing price on a paid type.
function glancePrice(plan, freeType) {
  const cost = plan?.final_cost;
  const missing =
    cost === null || cost === undefined || String(cost).trim() === '';
  const amount = Number(cost);
  if ((missing && freeType) || (!missing && amount === 0)) {
    return 'Free';
  }
  return missing || !Number.isFinite(amount) ? '—' : rupees(amount);
}

// The price on a membership type's tile, from its plans (null while they
// load): its cheapest plan's price before GST and the platform fee, "From
// ₹2,553" when others cost more, "Free", or '' when there is none to show.
export function typePrice(name, plans) {
  if (!Array.isArray(plans)) {
    return '';
  }
  const freeType = membershipTier(name) === 0;
  const prices = plans
    .map(plan => ({
      label: glancePrice(plan, freeType),
      amount: Number(plan?.final_cost) || 0,
    }))
    .filter(price => price.label !== '—')
    .sort((a, b) => a.amount - b.amount);
  if (!prices.length) {
    return '';
  }
  const [cheapest] = prices;
  return cheapest.amount > 0 && prices.at(-1).amount > cheapest.amount
    ? `From ${cheapest.label}`
    : cheapest.label;
}

// Plans at a glance: for each Compare Plans column (compareRows' columns,
// in tier order) its plans as rows, shortest first, each with its name,
// duration, contact views and price. plansByColumn[i] is column i's plans
// from memberships/{id}/plans, or null while they load; `status` is
// 'loading', 'failed' (pass failed[i] true), 'empty' or 'ready'.
export function glanceGroups(columns, plansByColumn, failed = []) {
  return (Array.isArray(columns) ? columns : []).map((column, i) => {
    const plans = plansByColumn?.[i];
    let status = 'ready';
    if (failed[i] && !Array.isArray(plans)) {
      status = 'failed';
    } else if (!Array.isArray(plans)) {
      status = 'loading';
    } else if (plans.length === 0) {
      status = 'empty';
    }
    const freeType = membershipTier(column?.name) === 0;
    const rows = (Array.isArray(plans) ? plans : [])
      .map((plan, index) => ({ plan, index }))
      .sort(
        (a, b) =>
          (Number(a.plan?.duration_days) || 0) -
            (Number(b.plan?.duration_days) || 0) || a.index - b.index,
      )
      .map(({ plan, index }) => {
        const contacts = Number(plan?.view_contact);
        return {
          key: String(plan?.id ?? index),
          name: glanceName(plan?.plan_name),
          duration: durationLabel(plan?.duration_days),
          contacts:
            plan?.view_contact === null ||
            plan?.view_contact === '' ||
            !Number.isFinite(contacts)
              ? '—'
              : String(contacts),
          price: glancePrice(plan, freeType),
        };
      });
    return { id: column?.id, name: column?.shortName, status, rows };
  });
}

// A plan's name inside a sentence, always followed by "membership" once:
// "Gold 90 membership", "Premium + membership".
export function membershipPhrase(name) {
  const text = membershipName(name).replace(/\s*membership$/i, '');
  return text ? `${text} membership` : 'new membership';
}

// The upgrade My Membership offers: the next membership type above the
// member's own in tier order (Free, Normal, Premium, Premium +), or null
// when there is none, or not enough has loaded to tell. plansByType[i] is
// types[i]'s plans, or null while they load. The member's type is the one
// holding their plan_id, never read from the plan's name ("GOLD+" is a
// Premium plan); no plan (0 or null) counts as Free. `gains` lists what the
// type adds: more contact views and a longer membership than the member's
// plan, then the COMPARE_SERVICES their type lacks. `price` and `total`
// (null without GST and fees) are its cheapest plan's.
export function nextUpgrade(member, types, plansByType) {
  const { hasPlan } = currentMembership(member);
  if (hasPlan === null) {
    return null;
  }
  const list = (Array.isArray(types) ? types : []).map((type, i) => ({
    type,
    tier: membershipTier(type?.name),
    plans: Array.isArray(plansByType?.[i]) ? plansByType[i] : null,
  }));
  const planId = Number(member.plan_id ?? 0);
  const isCurrent = plan => plan?.id != null && Number(plan.id) === planId;
  const own = list.find(item => item.plans?.some(isCurrent));
  if (hasPlan && !own) {
    return null;
  }
  const tier = hasPlan ? own.tier : 0;
  const next = list
    .filter(item => item.tier > tier && item.tier <= 3)
    .sort((a, b) => a.tier - b.tier)[0];
  const plans = (next?.plans || []).filter(
    plan => Number(plan?.final_cost) > 0,
  );
  if (!plans.length) {
    return null;
  }
  const current = own?.plans.find(isCurrent);
  const most = key => Math.max(...plans.map(plan => Number(plan[key]) || 0));
  const contacts = most('view_contact');
  const days = most('duration_days');
  const cheapest = planView(
    plans.reduce((a, b) =>
      Number(b.final_cost) < Number(a.final_cost) ? b : a,
    ),
  );
  return {
    typeId: next.type.id,
    name: membershipName(next.type.name),
    shortName: shortMembershipName(next.type.name),
    gains: [
      ...(contacts > (Number(current?.view_contact) || 0)
        ? [`Up to ${contacts} contact views`]
        : []),
      ...(days > (Number(current?.duration_days) || 0)
        ? [`Membership for up to ${durationLabel(days)}`]
        : []),
      ...COMPARE_SERVICES.filter(
        service =>
          service.label !== CONTACT_VIEWS &&
          service.tiers.includes(next.tier) &&
          !service.tiers.includes(tier),
      ).map(service => service.label),
    ],
    price: cheapest.price,
    total: cheapest.total,
  };
}
