import {
  birthParts,
  heightLabel,
  myProfileSections,
  partnerHeightLabel,
  partnerHeightPair,
} from '../src/screens/profile/myProfile';

test('heightLabel reads feet.inches', () => {
  expect(heightLabel('5.7')).toBe('5 ft 7 in');
  expect(heightLabel('5.10')).toBe('5 ft 10 in');
  expect(heightLabel(6)).toBe('6 ft');
  expect(heightLabel('0')).toBe('');
  expect(heightLabel(null)).toBe('');
  expect(heightLabel('Tall')).toBe('Tall');
});

test.each([
  // A whole 4–7 beside a decimal is feet.
  [5.6, 6, '5 ft 6 in', '6 ft 0 in'],
  [5, 5.4, '5 ft 0 in', '5 ft 4 in'],
  [4.6, 7, '4 ft 6 in', '7 ft 0 in'],
  // Slider positions.
  [10, 15, '5 ft 3 in', '5 ft 8 in'],
  [5, 6, '4 ft 10 in', '4 ft 11 in'],
  // 5.10 is stored as 5.1.
  [5.5, 5.1, '5 ft 5 in', '5 ft 10 in'],
  [5.8, 5.11, '5 ft 8 in', '5 ft 11 in'],
  [5.1, 5.1, '5 ft 1 in', '5 ft 1 in'],
  // The wrong way round.
  [5.4, 5.2, '5 ft 2 in', '5 ft 4 in'],
  [5.11, 5.1, '5 ft 1 in', '5 ft 11 in'],
  // One end only.
  [5.4, 0, '5 ft 4 in', ''],
  [null, 15, '', '5 ft 8 in'],
])('partnerHeightPair reads %s to %s', (from, to, low, high) => {
  expect(partnerHeightPair(from, to).map(h => h.label)).toEqual([low, high]);
});

test('partnerHeightLabel reads every stored form', () => {
  expect(partnerHeightLabel('5 ft 4 in')).toBe('5 ft 4 in');
  // Whole numbers 1-28 are slider positions, as the backend reads them.
  expect(partnerHeightLabel('5')).toBe('4 ft 10 in');
  expect(partnerHeightLabel('17')).toBe('5 ft 10 in');
  expect(partnerHeightLabel('5.0')).toBe('5 ft 0 in');
  expect(partnerHeightLabel('1')).toBe('4 ft 6 in');
  expect(partnerHeightLabel('28')).toBe('6 ft 9 in');
  expect(partnerHeightLabel('5.11')).toBe('5 ft 11 in');
  expect(partnerHeightLabel('0')).toBe('');
  expect(partnerHeightLabel('')).toBe('');
});

test.each([
  ['1995-05-10 10:30 AM', '10 May 1995', '10:30 AM'],
  ['1997-01-01 08:30:00 AM', '1 Jan 1997', '8:30 AM'],
  ['1994-01-09 10:00:00', '9 Jan 1994', '10:00 AM'],
  ['1994-01-09 22:30:00', '9 Jan 1994', '10:30 PM'],
  ['1994-01-09 00:15:00', '9 Jan 1994', '12:15 AM'],
  ['1994-01-09 12:15', '9 Jan 1994', '12:15 PM'],
  ['1994-1-9 9:5:00', '9 Jan 1994', '9:05 AM'],
  ['1995-05-10', '10 May 1995', ''],
  [null, '', ''],
  // Not a real date or time: kept as stored.
  ['1994-02-30 10:00:00', '1994-02-30', '10:00 AM'],
  ['0000-00-00 25:00:00', '0000-00-00', '25:00:00'],
  ['1994-01-09 14:30 PM', '9 Jan 1994', '14:30 PM'],
  ['1994-01-09 morning', '9 Jan 1994', 'morning'],
])('birthParts reads %s', (stored, date, time) => {
  expect(birthParts(stored)).toEqual({ date, time });
});

test('the Location section leaves out unpicked places', () => {
  const location = myProfileSections({
    city_living_in: 'Select City',
    state_living_in: 'Himachal Pradesh',
  }).find(section => section.key === 'location');
  expect(location.rows).toEqual([
    { label: 'State', value: 'Himachal Pradesh' },
  ]);
});

test('myProfileSections keeps all ten sections and drops empty rows', () => {
  const sections = myProfileSections(
    {
      about_me: ' Hello ',
      height: '5.7',
      religion: 'Hindu',
      cast: 'null',
      birth_date_time: '1995-05-10 10:30 AM',
      partner_age_from: 24,
      partner_age_to: 30,
      partner_height_from: '5',
      partner_annual_income_to: '10 Lakh',
      email: 'a@b.c',
    },
    '31',
  );
  expect(sections.map(s => s.title)).toEqual([
    'About Me',
    'Personal Details',
    'Religion & Community',
    'Astro & Kundli Details',
    'Education & Career',
    'Location',
    'Family Details',
    'Lifestyle',
    'Partner Preferences',
    'Contact Details',
  ]);
  const by = key => sections.find(s => s.key === key);
  expect(by('about').description).toBe('Hello');
  expect(by('personal').rows).toEqual([
    { label: 'Age', value: '31 years' },
    { label: 'Height', value: '5 ft 7 in' },
  ]);
  expect(by('religion').rows).toEqual([{ label: 'Religion', value: 'Hindu' }]);
  expect(by('astro').rows).toEqual([
    { label: 'Date of birth', value: '10 May 1995' },
    { label: 'Time of birth', value: '10:30 AM' },
  ]);
  expect(by('career').rows).toEqual([]);
  expect(by('partner').rows).toEqual([
    { label: 'Age', value: '24 – 30 years' },
    { label: 'Height', value: 'From 4 ft 10 in' },
    { label: 'Annual income', value: 'Up to 10 Lakh' },
  ]);
  expect(by('contact').rows).toEqual([{ label: 'Email', value: 'a@b.c' }]);
});
