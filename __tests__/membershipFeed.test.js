import {
  callbackWaitMessage,
  compareRows,
  currentMembership,
  membershipDate,
  membershipName,
  membershipPhrase,
  planServices,
  planView,
  purchaseView,
  rupees,
  sortMembershipTypes,
  termsPoints,
} from '../src/screens/membership/membershipFeed';

test('formats membership dates and rejects impossible ones', () => {
  expect(membershipDate('2026-12-05')).toBe('5 Dec 2026');
  expect(membershipDate('2026-01-31 10:00:00')).toBe('31 Jan 2026');
  expect(membershipDate('2026-02-30')).toBe('Unavailable');
  expect(membershipDate('05/12/2026')).toBe('Unavailable');
  expect(membershipDate(null)).toBe('Unavailable');
});

test('rupees drops .00 but keeps paise', () => {
  expect(rupees(1999)).toBe('₹1,999');
  expect(rupees('1999.5')).toBe('₹1,999.50');
  expect(rupees(null)).toBe('—');
});

const plan = days => ({
  plan_id: '4',
  plan_name: ' Gold ',
  plan_activation_date: '2026-11-01',
  membership_expires_on: '2026-12-15',
  membership_days_remaining: days,
});

test('the current plan comes from the profile; status from the expiry', () => {
  expect(currentMembership(plan(30))).toEqual({
    hasPlan: true,
    name: 'Gold',
    status: 'Active',
    activation: '1 Nov 2026',
    expiry: '15 Dec 2026',
    remaining: '30 days',
    notice: null,
  });
  expect(currentMembership(plan(8)).notice).toBeNull();
  expect(currentMembership(plan(7))).toMatchObject({
    status: 'Active',
    remaining: '7 days',
    notice: 'Membership expires in 7 days.',
  });
  expect(currentMembership(plan(1))).toMatchObject({
    remaining: '1 day',
    notice: 'Membership expires in 1 day.',
  });
  expect(currentMembership(plan(0))).toMatchObject({
    status: 'Active',
    remaining: 'Last day',
    notice: 'Membership expires today.',
  });
  expect(currentMembership(plan(-2))).toMatchObject({
    status: 'Inactive',
    remaining: 'Expired',
    notice: null,
  });
  expect(
    currentMembership({ ...plan(null), membership_expires_on: null }),
  ).toMatchObject({
    status: 'Unavailable',
    expiry: 'Unavailable',
    remaining: 'Unavailable',
    notice: null,
  });
  expect(currentMembership({ ...plan(3), plan_name: null }).name).toBe(
    'Plan details unavailable',
  );
});

test('no plan, or a profile that does not say', () => {
  expect(currentMembership({ plan_id: '0' })).toEqual({ hasPlan: false });
  expect(currentMembership({ plan_id: null })).toEqual({ hasPlan: false });
  expect(currentMembership({})).toEqual({ hasPlan: null });
  expect(currentMembership(null)).toEqual({ hasPlan: null });
  expect(currentMembership({ plan_id: 'abc' })).toEqual({ hasPlan: null });
});

test('a purchase shows its plan, amount and activation date', () => {
  expect(
    purchaseView({
      plan_name: 'Premium Plus',
      amount_in_paise: 199900,
      activated_on: '2026-11-01',
    }),
  ).toEqual({
    name: 'Premium + Membership',
    amount: '₹1,999',
    activated: '1 Nov 2026',
  });
  expect(purchaseView({})).toEqual({
    name: 'Membership plan',
    amount: '—',
    activated: 'Unavailable',
  });
});

test('a plan card shows price, discount and details', () => {
  expect(
    planView({
      id: 7,
      plan_name: 'Gold 90',
      duration_days: 90,
      view_contact: 30,
      view_profile: 100,
      plan_cost: 2500,
      discount_percentage: 20,
      final_cost: '2000.00',
    }),
  ).toEqual({
    key: '7',
    id: 7,
    amountInPaise: 200000,
    name: 'Gold 90',
    price: '₹2,000',
    discount: '20% OFF',
    regularPrice: 'Regular price: ₹2,500',
    rows: [
      ['Duration', '90 days'],
      ['Contact views', '30'],
      ['Profile views', '100'],
    ],
  });
  const plain = planView({
    id: 8,
    plan_name: 'Basic',
    discount_percentage: 0,
    final_cost: 500,
  });
  expect(plain.discount).toBe('');
  expect(plain.regularPrice).toBe('');
  expect(plain.rows.map(([, value]) => value)).toEqual(['—', '—', '—']);
});

test('services are split on underscores only, tidied and deduplicated', () => {
  expect(
    planServices(
      ' Unlimited Contact view _Profile Up-gradation,Registration & Management_Send Messages & Interests._ _Unlimited profile view_Unlimited Profile View',
    ),
  ).toEqual([
    'Unlimited Contact view',
    'Profile Up-gradation,Registration & Management',
    'Send Messages & Interests',
    'Unlimited profile view',
  ]);
  expect(planServices('Profile Display')).toEqual(['Profile Display']);
  expect(planServices('')).toEqual([]);
  expect(planServices(null)).toEqual([]);
  expect(planServices(undefined)).toEqual([]);
});

test('terms are split into sentences, each with a capital letter', () => {
  expect(
    termsPoints(
      'Filter profiles (Matching, Verified etc.) from search. Fees are charged, It can change.  if you like a profile, pay.\nNo refunds',
    ),
  ).toEqual([
    'Filter profiles (Matching, Verified etc.) from search.',
    'Fees are charged, It can change.',
    'If you like a profile, pay.',
    'No refunds',
  ]);
  expect(termsPoints('None')).toEqual([]);
  expect(termsPoints(' none. ')).toEqual([]);
  expect(termsPoints('')).toEqual([]);
  expect(termsPoints(null)).toEqual([]);
  expect(termsPoints(undefined)).toEqual([]);
});

test('the callback wait is in whole minutes', () => {
  expect(callbackWaitMessage(400)).toBe(
    'You can request another callback in 7 minutes.',
  );
  expect(callbackWaitMessage(30)).toBe(
    'You can request another callback in 1 minute.',
  );
  expect(callbackWaitMessage(undefined)).toBe('');
  expect(callbackWaitMessage(0)).toBe('');
});

test('membership types in tier order, others after in API order', () => {
  const api = [
    { id: 1, name: 'Normal Membership' },
    { id: 2, name: 'Premium Membership' },
    { id: 3, name: 'Free Membership' },
    { id: 4, name: 'Premium Plus' },
    { id: 5, name: 'Gold' },
    { id: 6, name: 'Silver' },
  ];
  expect(sortMembershipTypes(api).map(type => type.id)).toEqual([
    3, 1, 2, 4, 5, 6,
  ]);
  expect(sortMembershipTypes(null)).toEqual([]);
  // Does not change the list it was given.
  expect(api[0].id).toBe(1);
});

test('Premium Plus shows as Premium + Membership; other names as stored', () => {
  expect(membershipName('Premium Plus')).toBe('Premium + Membership');
  expect(membershipName('  premium   PLUS ')).toBe('Premium + Membership');
  expect(membershipName(' Gold ')).toBe('Gold');
  expect(membershipName('Premium+')).toBe('Premium + Membership');
  expect(membershipName('premium +')).toBe('Premium + Membership');
  expect(membershipName('Premium')).toBe('Premium');
  expect(membershipName(null)).toBe('');
});

test('a plan name in a sentence says membership once', () => {
  expect(membershipPhrase('Gold 90')).toBe('Gold 90 membership');
  expect(membershipPhrase('Premium+')).toBe('Premium + membership');
  expect(membershipPhrase('')).toBe('new membership');
});

test('a + in the name ranks like Plus', () => {
  expect(
    sortMembershipTypes([
      { id: 4, name: 'Premium + Membership' },
      { id: 2, name: 'Premium Membership' },
    ]).map(type => type.id),
  ).toEqual([2, 4]);
});

describe('compareRows', () => {
  // As stored locally: by id, with stray spaces, a full stop and repeats.
  const types = [
    {
      id: 1,
      name: 'Normal Membership',
      plan_guide:
        ' Unlimited Contact view _Priority Customer Support_Unlimited Chat masseges',
    },
    {
      id: 2,
      name: 'Premium Membership',
      plan_guide:
        'Unlimited Contact view_Send Unlimited Messages & Interests._Personal Relationship Manager',
    },
    {
      id: 3,
      name: 'Free Membership',
      plan_guide: 'Profile Registration_Upload Your Photographs',
    },
    {
      id: 4,
      name: 'Premium Plus',
      plan_guide:
        'Unlimited  Contact view_Send Unlimited Messages & Interests_Handpicked Matches_Handpicked Matches',
    },
  ];

  test('one column per type in tier order, with short names', () => {
    expect(compareRows(types).columns).toEqual([
      { id: 3, name: 'Free Membership', shortName: 'Free' },
      { id: 1, name: 'Normal Membership', shortName: 'Normal' },
      { id: 2, name: 'Premium Membership', shortName: 'Premium' },
      { id: 4, name: 'Premium + Membership', shortName: 'Premium +' },
    ]);
  });

  test('one row per service, ticked where a type lists it', () => {
    const rows = compareRows(types).rows.map(row => [row.label, row.included]);
    expect(rows).toEqual([
      ['Profile Registration', [true, false, false, false]],
      ['Upload Your Photographs', [true, false, false, false]],
      // Case, spaces and a final full stop do not make a new row.
      ['Unlimited Contact view', [false, true, true, true]],
      ['Priority Customer Support', [false, true, false, false]],
      // Different wording is a different row.
      ['Unlimited Chat masseges', [false, true, false, false]],
      ['Send Unlimited Messages & Interests', [false, false, true, true]],
      ['Personal Relationship Manager', [false, false, true, false]],
      ['Handpicked Matches', [false, false, false, true]],
    ]);
  });

  test('no types or no services give no rows', () => {
    expect(compareRows(null)).toEqual({ columns: [], rows: [] });
    expect(compareRows([{ id: 1, name: 'Free', plan_guide: null }]).rows).toEqual(
      [],
    );
  });
});
