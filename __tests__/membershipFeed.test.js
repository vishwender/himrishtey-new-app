import {
  callbackWaitMessage,
  COMPARE_SERVICES,
  compareRows,
  durationLabel,
  glanceGroups,
  currentMembership,
  membershipDate,
  membershipName,
  membershipPhrase,
  nextUpgrade,
  planServices,
  planView,
  purchaseView,
  rupees,
  sortMembershipTypes,
  termsPoints,
  typePrice,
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
    // No breakdown from the API: Buy pays the plan price.
    charges: [],
    total: null,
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

test('a plan with GST and a platform fee shows them and pays the total', () => {
  const view = planView({
    id: 9,
    plan_name: 'Gold',
    final_cost: '2015',
    price: {
      plan_in_paise: 201500,
      gst_in_paise: 36270,
      platform_fee_in_paise: 4030,
      total_in_paise: 241800,
    },
  });
  expect(view.price).toBe('₹2,015');
  expect(view.charges).toEqual([
    ['Plan price', '₹2,015'],
    ['GST (18%)', '₹362.70'],
    ['Platform fee (2%)', '₹40.30'],
  ]);
  expect(view.total).toBe('₹2,418');
  expect(view.amountInPaise).toBe(241800);
});

test('a breakdown without charges, or a broken one, changes nothing', () => {
  const none = planView({
    id: 1,
    final_cost: 1500,
    price: {
      plan_in_paise: 150000,
      gst_in_paise: 0,
      platform_fee_in_paise: 0,
      total_in_paise: 150000,
    },
  });
  expect(none.charges).toEqual([]);
  expect(none.total).toBeNull();
  expect(none.amountInPaise).toBe(150000);
  const broken = planView({
    id: 2,
    final_cost: 1500,
    price: { gst_in_paise: 'x' },
  });
  expect(broken.total).toBeNull();
  expect(broken.amountInPaise).toBe(150000);
  // Free: nothing to pay, so it cannot be bought.
  expect(
    planView({
      id: 3,
      final_cost: '',
      price: { plan_in_paise: 0, total_in_paise: 0 },
    }).amountInPaise,
  ).toBeNull();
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
  // As stored locally: by id, with the admin's differing service text.
  const types = [
    { id: 1, name: 'Normal Membership', plan_guide: 'Unlimited Chat masseges' },
    { id: 2, name: 'Premium Membership', plan_guide: '' },
    { id: 3, name: 'Free Membership', plan_guide: 'Profile Registration' },
    { id: 4, name: 'Premium Plus', plan_guide: null },
  ];

  test('one column per type in tier order, with short names', () => {
    expect(compareRows(types).columns).toEqual([
      { id: 3, name: 'Free Membership', shortName: 'Free' },
      { id: 1, name: 'Normal Membership', shortName: 'Normal' },
      { id: 2, name: 'Premium Membership', shortName: 'Premium' },
      { id: 4, name: 'Premium + Membership', shortName: 'Premium +' },
    ]);
  });

  test("the app's fixed services, ticked by tier, not plan_guide", () => {
    const rows = compareRows(types).rows.map(row => [row.label, row.included]);
    const all = [true, true, true, true];
    const paid = [false, true, true, true];
    const premium = [false, false, true, true];
    expect(rows).toEqual([
      ['Profile Registration & Display', all],
      ['Upload Your Photographs', all],
      ['Horoscope Entry', all],
      ['Unlimited Profile View & Search', all],
      ['Contact Views (as per plan)', paid],
      ['Send Unlimited Interests', paid],
      ['Profile Upgradation, Registration & Management', paid],
      ['Priority Customer Support', paid],
      ['Handpicked Matches According to Your Preference', premium],
      ['Free 5 Kundli Milan By a Qualified Astrologer', premium],
      ['Personal Relationship Manager', premium],
    ]);
    expect(COMPARE_SERVICES).toHaveLength(rows.length);
  });

  test('a type that is none of the tiers is not known; no types, no rows', () => {
    const { rows } = compareRows([
      { id: 3, name: 'Free Membership' },
      { id: 9, name: 'Festive Offer' },
    ]);
    expect(rows[0].included).toEqual([true, null]);
    expect(compareRows(null)).toEqual({ columns: [], rows: [] });
  });
});

describe('durationLabel', () => {
  test('years, months, rounded months over a year, else days', () => {
    expect(durationLabel(365)).toBe('1 year');
    expect(durationLabel(730)).toBe('2 years');
    expect(durationLabel(150)).toBe('5 months');
    expect(durationLabel(30)).toBe('1 month');
    expect(durationLabel(430)).toBe('14 months');
    expect(durationLabel(100)).toBe('100 days');
    expect(durationLabel('1')).toBe('1 day');
  });

  test('missing or unusable lengths are a dash', () => {
    [null, undefined, '', 0, -5, 2.5, 'soon'].forEach(value =>
      expect(durationLabel(value)).toBe('—'),
    );
  });
});

test('typePrice gives a type its tile price', () => {
  const plans = (...costs) => costs.map(final_cost => ({ final_cost }));
  expect(typePrice('Premium', plans('3000', '2553.00'))).toBe('From ₹2,553');
  expect(typePrice('Premium', plans(2553))).toBe('₹2,553');
  expect(typePrice('Premium', plans(2553, '2553.00'))).toBe('₹2,553');
  expect(typePrice('Premium', plans(null, 2553))).toBe('₹2,553');
  expect(typePrice('Free Membership', plans(0))).toBe('Free');
  expect(typePrice('Free Membership', plans(null))).toBe('Free');
  // Nothing to show: still loading, no plans, no readable price.
  expect(typePrice('Premium', undefined)).toBe('');
  expect(typePrice('Premium', [])).toBe('');
  expect(typePrice('Premium', plans(null))).toBe('');
});

describe('glanceGroups', () => {
  // As stored locally.
  const columns = [
    { id: 3, name: 'Free Membership', shortName: 'Free' },
    { id: 1, name: 'Normal Membership', shortName: 'Normal' },
    { id: 4, name: 'Premium + Membership', shortName: 'Premium +' },
  ];
  const plans = [
    [
      {
        id: 9,
        plan_name: 'Free',
        duration_days: 100,
        view_contact: 0,
        final_cost: '',
      },
    ],
    [
      {
        id: 2,
        plan_name: 'Gold',
        duration_days: 365,
        view_contact: 40,
        final_cost: '2015',
      },
      {
        id: 1,
        plan_name: 'SILVER',
        duration_days: 150,
        view_contact: 20,
        final_cost: 1500,
      },
    ],
    [
      {
        id: 6,
        plan_name: 'Premium+',
        duration_days: 430,
        view_contact: 80,
        final_cost: '5100.00',
      },
    ],
  ];

  test('each type its plans, shortest first, in everyday words', () => {
    expect(glanceGroups(columns, plans)).toEqual([
      {
        id: 3,
        name: 'Free',
        status: 'ready',
        rows: [
          {
            key: '9',
            name: 'Free',
            duration: '100 days',
            contacts: '0',
            price: 'Free',
          },
        ],
      },
      {
        id: 1,
        name: 'Normal',
        status: 'ready',
        rows: [
          // All-capitals names read as names.
          {
            key: '1',
            name: 'Silver',
            duration: '5 months',
            contacts: '20',
            price: '₹1,500',
          },
          {
            key: '2',
            name: 'Gold',
            duration: '1 year',
            contacts: '40',
            price: '₹2,015',
          },
        ],
      },
      {
        id: 4,
        name: 'Premium +',
        status: 'ready',
        rows: [
          {
            key: '6',
            name: 'Premium +',
            duration: '14 months',
            contacts: '80',
            price: '₹5,100',
          },
        ],
      },
    ]);
  });

  test('loading, failed and empty types; missing values', () => {
    const groups = glanceGroups(
      columns,
      [
        null,
        null,
        [
          {
            id: 7,
            plan_name: 'GOLD+',
            duration_days: null,
            view_contact: null,
            final_cost: null,
          },
        ],
      ],
      [false, true, false],
    );
    expect(groups.map(group => group.status)).toEqual([
      'loading',
      'failed',
      'ready',
    ]);
    // A paid type without a price is not "Free".
    expect(groups[2].rows).toEqual([
      { key: '7', name: 'Gold+', duration: '—', contacts: '—', price: '—' },
    ]);
    expect(glanceGroups(columns.slice(0, 1), [[]])[0].status).toBe('empty');
    expect(glanceGroups(null, null)).toEqual([]);
  });
});

describe('nextUpgrade', () => {
  // As the API sends them: by id, not in tier order.
  const types = [
    { id: 1, name: 'Normal Membership' },
    { id: 2, name: 'Premium Membership' },
    { id: 3, name: 'Free Membership' },
    { id: 4, name: 'Premium Plus' },
  ];
  const makePlan = (
    id,
    plan_name,
    duration_days,
    view_contact,
    final_cost,
  ) => ({
    id,
    plan_name,
    duration_days,
    view_contact,
    final_cost,
  });
  const plans = [
    [
      makePlan(2, 'SILVER', 150, 20, '1500'),
      makePlan(19, 'Gold', 365, 40, '2015'),
    ],
    [
      {
        ...makePlan(12, 'SILVER+', 150, 50, '2553'),
        price: {
          plan_in_paise: 255300,
          gst_in_paise: 45954,
          platform_fee_in_paise: 5106,
          total_in_paise: 306360,
        },
      },
      makePlan(20, 'GOLD+', 365, 70, '3519'),
    ],
    [makePlan(0, 'Free', 100, 0, null)],
    [makePlan(21, 'Premium+', 430, 80, '5100')],
  ];
  const upgrade = (plan_id, byType = plans) =>
    nextUpgrade({ plan_id }, types, byType);

  test('offers the next type up, with what it adds', () => {
    expect(upgrade('19')).toEqual({
      typeId: 2,
      name: 'Premium Membership',
      shortName: 'Premium',
      gains: [
        'Up to 70 contact views',
        'Handpicked Matches According to Your Preference',
        'Free 5 Kundli Milan By a Qualified Astrologer',
        'Personal Relationship Manager',
      ],
      price: '₹2,553',
      total: '₹3,063.60',
    });
    expect(upgrade(0).shortName).toBe('Normal');
    expect(upgrade(null).shortName).toBe('Normal');
  });

  test('reads the type from plan_id: GOLD+ is Premium, not Premium +', () => {
    expect(upgrade(20)).toMatchObject({
      typeId: 4,
      shortName: 'Premium +',
      gains: ['Up to 80 contact views', 'Membership for up to 14 months'],
      total: null,
    });
  });

  test('nothing at the top, for an unknown plan or before plans load', () => {
    expect(upgrade(21)).toBeNull();
    expect(upgrade(99)).toBeNull();
    expect(upgrade(undefined)).toBeNull();
    // Premium still loading: does not skip ahead to Premium +.
    expect(upgrade(19, [plans[0], null, plans[2], plans[3]])).toBeNull();
    expect(nextUpgrade({ plan_id: 19 }, undefined, [])).toBeNull();
  });
});
