import {
  ageOn,
  birthTime,
  castesFor,
  dobLimits,
  dobParts,
  dobValue,
  initialForm,
  ownMaritalStatuses,
  stepPayload,
  validateStep,
} from '../src/screens/auth/signup/signupForm';

test("a member's own marital status list leaves out Any", () => {
  expect(
    ownMaritalStatuses(['Never Married', ' any ', 'Widow', 'Any']),
  ).toEqual(['Never Married', 'Widow']);
  expect(
    ownMaritalStatuses([{ value: 'Any', label: 'Any' }, { value: 'Widow' }]),
  ).toEqual([{ value: 'Widow' }]);
  expect(ownMaritalStatuses(undefined)).toEqual([]);
  expect(ownMaritalStatuses(null)).toEqual([]);
});

const today = new Date(2026, 11, 11); // 11 Dec 2026

const account = {
  ...initialForm,
  profile_created_for: 'Self',
  full_name: '  Asha Sharma ',
  gender: 'Female',
  dob_day: '15',
  dob_month: '01',
  dob_year: '1998',
  mobile_number: '9876543210',
  email: ' asha@example.com ',
  password: 'secret123',
  password_confirmation: 'secret123',
  terms_accepted: true,
};

describe('step 1', () => {
  test('a complete form is valid and builds the API payload', () => {
    expect(validateStep(1, account, today)).toEqual({});
    expect(stepPayload(1, account)).toEqual({
      profile_created_for: 'Self',
      full_name: 'Asha Sharma',
      email: 'asha@example.com',
      mobile_number: '9876543210',
      gender: 'Female',
      birth_date_time: '1998-01-15',
      password: 'secret123',
    });
  });

  test('flags missing and invalid fields', () => {
    const errors = validateStep(1, initialForm, today);
    expect(Object.keys(errors).sort()).toEqual(
      [
        'dob',
        'email',
        'full_name',
        'gender',
        'mobile_number',
        'password',
        'profile_created_for',
        'terms_accepted',
      ].sort(),
    );
  });

  test('rejects impossible dates and under-18s', () => {
    expect(
      validateStep(1, { ...account, dob_day: '31', dob_month: '02' }, today)
        .dob,
    ).toMatch(/does not exist/);
    expect(
      validateStep(1, { ...account, dob_year: '2010' }, today).dob,
    ).toMatch(/at least 18/);
  });

  test('requires the terms to be accepted, but does not send them', () => {
    expect(
      validateStep(1, { ...account, terms_accepted: false }, today)
        .terms_accepted,
    ).toBe('Please accept the Terms and Conditions to continue.');
    expect(stepPayload(1, account)).not.toHaveProperty('terms_accepted');
  });

  test('accepts a 6-character password but not 5', () => {
    const five = {
      ...account,
      password: 'abc12',
      password_confirmation: 'abc12',
    };
    const six = {
      ...account,
      password: 'abc123',
      password_confirmation: 'abc123',
    };
    expect(validateStep(1, five, today).password).toBe(
      'Use at least 6 characters.',
    );
    expect(validateStep(1, six, today)).toEqual({});
  });

  test('requires matching passwords', () => {
    expect(
      validateStep(1, { ...account, password_confirmation: 'other1234' }, today)
        .password_confirmation,
    ).toBe('Passwords do not match.');
  });
});

test('age counts whole years up to the birthday', () => {
  expect(
    ageOn({ dob_year: '2008', dob_month: '12', dob_day: '11' }, today),
  ).toBe(18);
  expect(
    ageOn({ dob_year: '2008', dob_month: '12', dob_day: '12' }, today),
  ).toBe(17);
});

test('the date picker allows ages 18 to 75 and opens 25 years back', () => {
  const { minimumDate, maximumDate, defaultDate } = dobLimits(today);
  expect(minimumDate).toEqual(new Date(1951, 0, 1));
  expect(maximumDate).toEqual(new Date(2008, 11, 11));
  expect(defaultDate).toEqual(new Date(2001, 11, 11));
});

test('converts between the form date parts and YYYY-MM-DD', () => {
  expect(dobValue(account)).toBe('1998-01-15');
  expect(dobValue(initialForm)).toBe('');
  expect(dobParts('1998-01-15')).toEqual({
    dob_year: '1998',
    dob_month: '01',
    dob_day: '15',
  });
  expect(dobParts('')).toEqual({ dob_year: '', dob_month: '', dob_day: '' });
});

test('step 2 sends birth time as hh:mm AM', () => {
  const form = {
    ...initialForm,
    birth_hour: '07',
    birth_minute: '30',
    birth_period: 'AM',
    height: '5.8',
    country_living_in: 'India',
    state_living_in: 'Himachal Pradesh',
    city_living_in: 'Mandi',
  };
  expect(birthTime(form)).toBe('07:30 AM');
  expect(validateStep(2, form)).toEqual({});
  expect(stepPayload(2, form)).toEqual({
    birth_time: '07:30 AM',
    height: '5.8',
    country_living_in: 'India',
    state_living_in: 'Himachal Pradesh',
    city_living_in: 'Mandi',
  });
  expect(validateStep(2, initialForm).birth_time).toBeDefined();
});

test('steps 3 and 4 require every field', () => {
  expect(Object.keys(validateStep(3, initialForm))).toHaveLength(4);
  expect(Object.keys(validateStep(4, initialForm))).toHaveLength(6);
});

test('castes are filtered by religion, falling back to all', () => {
  const castes = [
    { name: 'Rajput', religion: 'Hindu' },
    { name: 'Jat', religion: 'Sikh' },
    { name: 'Rajput', religion: 'Sikh' },
  ];
  expect(castesFor(castes, 'Sikh')).toEqual(['Jat', 'Rajput']);
  expect(castesFor(castes, 'Buddhist')).toEqual(['Rajput', 'Jat']);
});
