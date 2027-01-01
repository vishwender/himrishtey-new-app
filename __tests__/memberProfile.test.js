import {
  display,
  glanceFacts,
  inRows,
  interestButton,
  lastSeenInfo,
  profileLocation,
  profileSections,
  ABOUT_ME_EMPTY,
  shareMessage,
  validateReport,
} from '../src/screens/profile/memberProfile';

test('display trims and blanks null-ish values', () => {
  expect(display('  x ')).toBe('x');
  expect(display(0)).toBe('0');
  expect(display(null)).toBe('');
  expect(display('null')).toBe('');
});

test('profileLocation joins city, state and country without repeats', () => {
  expect(
    profileLocation({
      city_living_in: 'Delhi',
      state_living_in: 'Delhi',
      country_living_in: 'India',
    }),
  ).toBe('Delhi, India');
});

test('lastSeenInfo gives a rough time and tone by calendar day', () => {
  const now = new Date(2026, 11, 28, 9, 30);
  const info = date => {
    const { label, tone } = lastSeenInfo(date, now);
    return [label, tone];
  };
  expect(lastSeenInfo('2026-12-28', now)).toEqual({
    label: 'Active today',
    tone: 'recent',
    today: true,
  });
  expect(info('2026-12-27')).toEqual(['Active yesterday', 'recent']);
  expect(lastSeenInfo('2026-12-27', now).today).toBe(false);
  expect(info('2026-12-25')).toEqual(['Active 3 days ago', 'week']);
  expect(info('2026-12-22')).toEqual(['Active 6 days ago', 'week']);
  expect(info('2026-12-21')).toEqual(['Active 1 week ago', 'week']);
  expect(info('2026-12-14')).toEqual(['Active 2 weeks ago', 'week']);
  expect(info('2026-11-29')).toEqual(['Active 4 weeks ago', 'week']);
  // 30 days or more: no pill.
  expect(lastSeenInfo('2026-11-28', now)).toBeNull();
  expect(lastSeenInfo('2025-01-01', now)).toBeNull();
  // Calendar days, whatever the hour: late yesterday is still yesterday.
  expect(lastSeenInfo('2026-12-27', new Date(2026, 11, 28, 0, 5)).label).toBe(
    'Active yesterday',
  );
  // A phone clock behind India's.
  expect(info('2026-12-29')).toEqual(['Active today', 'recent']);
});

test('lastSeenInfo gives nothing without a readable date', () => {
  const now = new Date(2026, 11, 28);
  for (const value of [
    null,
    undefined,
    '',
    'null',
    '12-28-2026',
    '2026-02-30',
    '2026-13-01',
  ]) {
    expect(lastSeenInfo(value, now)).toBeNull();
  }
});

test('profileSections keeps only sections and rows with data', () => {
  const sections = profileSections(
    {
      height: '5\' 6"',
      religion: 'Hindu',
      cast: ' ',
      education: 'B.Tech',
      city_living_in: 'Shimla',
      birth_date_time: '1998-04-02 10:30 AM',
      mobile_number: '9999999999',
    },
    '28',
  );
  // Contact Details is left out: ContactDetails unlocks it. About Me
  // stays when empty, saying so.
  expect(sections.map(s => s.title)).toEqual([
    'About Me',
    'Personal Details',
    'Religion & Community',
    'Astro & Kundli Details',
    'Education & Career',
    'Location',
  ]);
  expect(sections[0]).toEqual({
    key: 'about',
    title: 'About Me',
    description: '',
    rows: [],
    emptyText: ABOUT_ME_EMPTY,
  });
  expect(sections[1].rows).toEqual([
    { label: 'Age', value: '28 years' },
    { label: 'Height', value: '5\' 6"' },
  ]);
  expect(sections[2].rows).toEqual([{ label: 'Religion', value: 'Hindu' }]);
  expect(sections[3].rows).toEqual([
    { label: 'Date of birth', value: '2 Apr 1998' },
    { label: 'Time of birth', value: '10:30 AM' },
  ]);
});

test('profileSections shows About Me first and Partner Preferences', () => {
  const sections = profileSections({
    about_me: 'Hello',
    diet: 'Veg',
    about_my_partner: 'Kind',
    partner_age_from: '27',
    partner_age_to: '32',
    partner_height_from: '10',
    partner_height_to: '15',
    partner_religion: 'Hindu,Sikh',
  });
  expect(sections.map(s => s.title)).toEqual([
    'About Me',
    'Lifestyle',
    'Partner Preferences',
  ]);
  expect(sections[0]).toEqual({
    key: 'about',
    title: 'About Me',
    description: 'Hello',
    rows: [],
  });
  expect(sections[2].description).toBe('Kind');
  expect(sections[2].rows).toEqual([
    { label: 'Age', value: '27 – 32 years' },
    // Slider positions: 10 is 5 ft 3 in, 15 is 5 ft 8 in.
    { label: 'Height', value: '5 ft 3 in – 5 ft 8 in' },
    { label: 'Religion', value: 'Hindu,Sikh' },
  ]);
});

test('profileSections shows heights in feet and inches', () => {
  const rows = profileSections({ height: '5.5' }).flatMap(
    section => section.rows,
  );
  expect(rows).toContainEqual({ label: 'Height', value: '5 ft 5 in' });
});

test('glanceFacts lists the facts that are set', () => {
  expect(
    glanceFacts({
      height: '5.5',
      marital_status: 'Never Married',
      religion: 'Hindu',
      cast: 'Rajput',
      mother_tongue: '',
      education: 'M.A.',
      occupation: 'accounts',
      diet: 'Veg',
    }),
  ).toEqual([
    { key: 'marital', label: 'Marital status', value: 'Never Married' },
    { key: 'religion', label: 'Religion', value: 'Hindu' },
    { key: 'caste', label: 'Caste', value: 'Rajput' },
    { key: 'education', label: 'Education', value: 'M.A.' },
    // Stored in lower case, shown with a capital.
    { key: 'profession', label: 'Profession', value: 'Accounts' },
  ]);
  expect(glanceFacts(null)).toEqual([]);
});

test('inRows groups items in twos', () => {
  expect(inRows([1, 2, 3, 4, 5])).toEqual([[1, 2], [3, 4], [5]]);
  expect(inRows([])).toEqual([]);
});

test('interestButton follows the interest status', () => {
  expect(interestButton(null)).toEqual({
    label: 'Send Interest',
    action: 'send',
  });
  expect(interestButton({ sent: false })).toEqual({
    label: 'Send Interest',
    action: 'send',
  });
  expect(interestButton({ sent: true, interest: { status: 0 } })).toEqual({
    label: 'Cancel Interest',
    action: 'cancel',
  });
  expect(interestButton({ sent: true, interest: { status: '1' } }).label).toBe(
    'Accepted',
  );
  expect(interestButton({ sent: true, interest: { status: '2' } }).label).toBe(
    'Interest Rejected',
  );
  expect(interestButton({ sent: true, interest: null }).action).toBeNull();
});

test('shareMessage lists name, location, profile ID and brand', () => {
  expect(
    shareMessage({
      full_name: 'Asha',
      profile_id: 'HR7',
      city_living_in: 'Shimla',
      state_living_in: 'Himachal Pradesh',
      country_living_in: 'India',
    }),
  ).toBe(
    'Asha,\nShimla, Himachal Pradesh, India,\nProfile ID: HR7.\nHimRishtey',
  );
  expect(shareMessage({ full_name: 'Asha', profile_id: 'HR7' })).toBe(
    'Asha,\nProfile ID: HR7.\nHimRishtey',
  );
  expect(shareMessage({ profile_id: 'HR7' })).toBe(
    'This member,\nProfile ID: HR7.\nHimRishtey',
  );
});

test('validateReport needs a reason and what happened', () => {
  expect(validateReport({ reason: '', details: ' ' })).toEqual({
    reason: 'Choose a reason.',
    details: 'Tell us what happened.',
  });
  expect(validateReport({ reason: 'Other', details: 'x' })).toEqual({});
});
