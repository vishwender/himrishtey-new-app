import {
  display,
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
      birth_date_time: '1998-04-02 10:30:00',
    },
    '28',
  );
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
  ]);
});

test('profileSections shows descriptions and alternative field names', () => {
  const sections = profileSections({
    about_me: 'Hello',
    diet: '',
    eating_habits: 'Veg',
  });
  expect(sections[0]).toEqual({
    title: 'About Me',
    description: 'Hello',
    rows: [],
  });
  expect(sections[1]).toEqual({
    title: 'Lifestyle',
    description: '',
    rows: [{ label: 'Diet', value: 'Veg' }],
  });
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
