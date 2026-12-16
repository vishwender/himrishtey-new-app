import {
  display,
  glanceFacts,
  inRows,
  interestButton,
  profileLocation,
  profileSections,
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
  // Contact Details is left out: ContactDetails unlocks it.
  expect(sections.map(s => s.title)).toEqual([
    'Personal Details',
    'Religion & Community',
    'Astro & Kundli Details',
    'Education & Career',
    'Location',
  ]);
  expect(sections[0].rows).toEqual([
    { label: 'Age', value: '28 years' },
    { label: 'Height', value: '5\' 6"' },
  ]);
  expect(sections[1].rows).toEqual([{ label: 'Religion', value: 'Hindu' }]);
  expect(sections[2].rows).toEqual([
    { label: 'Date of Birth', value: '1998-04-02' },
    { label: 'Time of Birth', value: '10:30 AM' },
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
    { key: 'marital', label: 'Marital Status', value: 'Never Married' },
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

test('shareMessage names the member, brand and profile ID', () => {
  expect(shareMessage({ full_name: 'Asha', profile_id: 'HR7' })).toBe(
    'View Asha on HimRishtey. Profile ID: HR7. Search this ID in the app.',
  );
});

test('validateReport checks every field', () => {
  expect(
    validateReport({ name: '', email: 'x', reason: '', details: ' ' }),
  ).toEqual({
    name: 'Enter your name.',
    email: 'Enter a valid email address.',
    reason: 'Choose a reason.',
    details: 'Tell us what happened.',
  });
  expect(
    validateReport({
      name: 'A',
      email: 'a@b.co',
      reason: 'Other',
      details: 'x',
    }),
  ).toEqual({});
});
