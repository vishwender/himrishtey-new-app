import {
  INITIAL_FILTERS,
  ageOptions,
  casteOptions,
  searchParams,
  validateProfileId,
  validateSearch,
  withNoFilter,
} from '../src/screens/search/searchForm';

const filters = extra => ({ ...INITIAL_FILTERS, ...extra });

test('ageOptions runs from 18 to 70 and withNoFilter puts Any first', () => {
  const ages = ageOptions();
  expect(ages[0]).toBe('18');
  expect(ages.at(-1)).toBe('70');
  expect(withNoFilter(['a'])).toEqual([{ value: '', label: 'Any' }, 'a']);
});

test('casteOptions narrows to the religion, or lists all castes', () => {
  const castes = [
    { name: 'Rajput', religion: 'Hindu' },
    { name: 'Jat', religion: 'Sikh' },
    { name: 'Jat', religion: 'Hindu' },
  ];
  expect(casteOptions(castes, 'Sikh')).toEqual(['Jat']);
  expect(casteOptions(castes, '')).toEqual(['Rajput', 'Jat']);
});

test('searchParams sends only the mode’s fields and skips Any', () => {
  const values = filters({
    age_from: '25',
    religion: 'Hindu',
    mother_tongue: 'Pahari',
    country_living_in: 'India',
    country_id: 101,
    education: ' B.Tech',
  });
  expect(searchParams('quick', values)).toEqual({
    age_from: '25',
    religion: 'Hindu',
  });
  expect(searchParams('advanced', values)).toEqual({
    age_from: '25',
    religion: 'Hindu',
    mother_tongue: 'Pahari',
    country_living_in: 'India',
    education: ' B.Tech',
  });
});

test('validateSearch needs a Quick filter and ordered ranges', () => {
  expect(validateSearch('quick', filters())).toEqual({
    form: 'Choose at least one filter.',
  });
  expect(validateSearch('advanced', filters())).toEqual({});
  expect(
    validateSearch('quick', filters({ age_from: '30', age_to: '25' })),
  ).toEqual({
    age_to: 'Must be at least the minimum age.',
  });
  expect(
    validateSearch(
      'advanced',
      filters({ height_from: '5.8', height_to: '5.2' }),
    ),
  ).toEqual({ height_to: 'Must be at least the minimum height.' });
  // 5 ft 10 in is above 5 ft 9 in, though 5.10 < 5.9 as numbers.
  expect(
    validateSearch(
      'advanced',
      filters({ height_from: '5.9', height_to: '5.10' }),
    ),
  ).toEqual({});
  expect(
    validateSearch(
      'advanced',
      filters({ height_from: '5.11', height_to: '5.2' }),
    ),
  ).toEqual({ height_to: 'Must be at least the minimum height.' });
  // Quick ignores height.
  expect(
    validateSearch(
      'quick',
      filters({ religion: 'Hindu', height_from: '6', height_to: '5' }),
    ),
  ).toEqual({});
});

test('validateProfileId', () => {
  expect(validateProfileId('  ')).toBe('Enter a profile ID.');
  expect(validateProfileId('HR1')).toBe('');
});
