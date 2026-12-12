import {
  birthParts,
  heightLabel,
  myProfileSections,
  partnerHeightLabel,
  profileAge,
  summaryStats,
} from '../src/screens/profile/myProfile';

test('heightLabel reads feet.inches', () => {
  expect(heightLabel('5.7')).toBe('5 ft 7 in');
  expect(heightLabel('5.10')).toBe('5 ft 10 in');
  expect(heightLabel(6)).toBe('6 ft');
  expect(heightLabel('0')).toBe('');
  expect(heightLabel(null)).toBe('');
  expect(heightLabel('Tall')).toBe('Tall');
});

test('partnerHeightLabel reads every stored form', () => {
  expect(partnerHeightLabel('5 ft 4 in')).toBe('5 ft 4 in');
  expect(partnerHeightLabel('5')).toBe('5 ft 0 in');
  expect(partnerHeightLabel('1')).toBe('4 ft 6 in');
  expect(partnerHeightLabel('28')).toBe('6 ft 9 in');
  expect(partnerHeightLabel('5.11')).toBe('5 ft 11 in');
  expect(partnerHeightLabel('0')).toBe('');
  expect(partnerHeightLabel('')).toBe('');
});

test('birthParts splits date and time', () => {
  expect(birthParts('1995-05-10 10:30 AM')).toEqual({
    date: '1995-05-10',
    time: '10:30 AM',
  });
  expect(birthParts('1995-05-10')).toEqual({ date: '1995-05-10', time: '' });
  expect(birthParts(null)).toEqual({ date: '', time: '' });
});

test('summaryStats keeps the set values', () => {
  expect(summaryStats({ height: '5.7', occupation: 'Teacher' })).toEqual([
    { label: 'Height', value: '5 ft 7 in' },
    { label: 'Profession', value: 'Teacher' },
  ]);
  expect(summaryStats(null)).toEqual([]);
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
    { label: 'Date of Birth', value: '1995-05-10' },
    { label: 'Time of Birth', value: '10:30 AM' },
  ]);
  expect(by('career').rows).toEqual([]);
  expect(by('partner').rows).toEqual([
    { label: 'Age', value: '24 – 30 years' },
    { label: 'Height', value: 'From 5 ft 0 in' },
    { label: 'Annual Income', value: 'Up to 10 Lakh' },
  ]);
  expect(by('contact').rows).toEqual([{ label: 'Email', value: 'a@b.c' }]);
});

test('profileAge reads the date even when the time is not parseable', () => {
  const today = new Date(2026, 11, 12);
  expect(profileAge({ birth_date_time: '2000-04-04 10:30 AM' }, today)).toBe(
    '26',
  );
  expect(profileAge({ age: 31 }, today)).toBe('31');
  expect(profileAge({}, today)).toBeNull();
});
