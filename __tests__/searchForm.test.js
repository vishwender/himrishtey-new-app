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

test('Advanced sends the job location trimmed, the income range and family filters', () => {
  const values = filters({
    job_location: '  Palampur ',
    annual_income_from: '2 Lakh',
    annual_income_to: 'More Than 50 Lakh',
    family_type: 'Joint',
    family_status: 'Upper Middle Class',
    employed_in: 'Private Sector',
  });
  expect(searchParams('advanced', values)).toEqual({
    job_location: 'Palampur',
    annual_income_from: '2 Lakh',
    annual_income_to: 'More Than 50 Lakh',
    family_type: 'Joint',
    family_status: 'Upper Middle Class',
    employed_in: 'Private Sector',
  });
  // Quick sends none of them; a blank job location is not sent.
  expect(searchParams('quick', values)).toEqual({});
  expect(searchParams('advanced', filters({ job_location: '   ' }))).toEqual(
    {},
  );
  expect(INITIAL_FILTERS).not.toHaveProperty('annual_income');
});

test('validateSearch orders the income range by the list, not the text', () => {
  const incomes = ['1 Lakh', '2 Lakh', '10 Lakh', 'More Than 50 Lakh'];
  const range = (from, to) =>
    validateSearch(
      'advanced',
      filters({ annual_income_from: from, annual_income_to: to }),
      incomes,
    );
  // '10 Lakh' sorts before '2 Lakh' as text, but comes after it in the list.
  expect(range('2 Lakh', '10 Lakh')).toEqual({});
  expect(range('10 Lakh', '2 Lakh')).toEqual({
    annual_income_to: 'Must be at least the minimum income.',
  });
  expect(range('2 Lakh', '2 Lakh')).toEqual({});
  expect(range('', '1 Lakh')).toEqual({});
  expect(range('More Than 50 Lakh', '')).toEqual({});
  // Without the list (options not loaded) the API checks the order.
  expect(
    validateSearch(
      'advanced',
      filters({ annual_income_from: '10 Lakh', annual_income_to: '2 Lakh' }),
    ),
  ).toEqual({});
});

test('validateProfileId', () => {
  expect(validateProfileId('  ')).toBe('Enter a profile ID.');
  expect(validateProfileId('HR1')).toBe('');
});
