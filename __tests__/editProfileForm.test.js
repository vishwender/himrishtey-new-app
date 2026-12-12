import {
  EDIT_SECTIONS,
  basicForm,
  careerForm,
  careerPayload,
  changedFields,
  stored,
  casteChoices,
  religionForm,
  religionPayload,
  withReligion,
  childrenEditable,
  heightChoices,
  minuteChoices,
  parseBirth,
  personalForm,
  personalPayload,
  validatePersonal,
  withCurrent,
  withMaritalStatus,
  basicPayload,
  firstFieldErrors,
  isEditReady,
  validateBasic,
} from '../src/screens/profile/edit/editProfileForm';

const member = {
  full_name: ' Asha ',
  email: 'asha@example.com',
  mobile_number: '+91 98765 43210',
  alternate_number: null,
  whatsapp_number: 'null',
};

test('the hub lists eight sections; only built forms have a route', () => {
  expect(EDIT_SECTIONS).toHaveLength(8);
  expect(EDIT_SECTIONS.filter(s => s.route).map(s => s.route)).toEqual([
    'EditBasic',
    'EditPersonal',
    'EditReligion',
    'EditEducationCareer',
  ]);
  expect(isEditReady('EditBasic')).toBe(true);
  expect(isEditReady('EditFamily')).toBe(false);
  expect(isEditReady(undefined)).toBe(false);
});

test('firstFieldErrors keeps the first message per field', () => {
  expect(
    firstFieldErrors({ email: ['Taken.', 'Other'], full_name: 'Required.' }),
  ).toEqual({ email: 'Taken.', full_name: 'Required.' });
  expect(firstFieldErrors(undefined)).toEqual({});
});

test('basicForm reads the profile as strings', () => {
  expect(basicForm(member)).toEqual({
    full_name: 'Asha',
    email: 'asha@example.com',
    mobile_number: '+91 98765 43210',
    alternate_number: '',
    whatsapp_number: '',
  });
});

test('validateBasic checks only what changed, so legacy values save', () => {
  const original = basicForm(member);
  expect(validateBasic(original, original)).toEqual({});

  expect(
    validateBasic(
      {
        ...original,
        full_name: '  ',
        email: 'bad',
        mobile_number: '12345',
        alternate_number: '555',
        whatsapp_number: '9876543210',
      },
      original,
    ),
  ).toEqual({
    full_name: 'Enter your full name.',
    email: 'Enter a valid email address.',
    mobile_number: 'Enter a valid 10-digit mobile number.',
    alternate_number:
      'Enter a valid 10-digit mobile number, or leave it empty.',
  });
});

test('basicPayload sends email and mobile only when changed', () => {
  const original = basicForm(member);
  expect(basicPayload(original, original)).toEqual({
    full_name: 'Asha',
    alternate_number: null,
    whatsapp_number: null,
  });
  expect(
    basicPayload(
      {
        ...original,
        email: ' new@example.com ',
        mobile_number: '9876543210',
        whatsapp_number: ' 9123456789 ',
      },
      original,
    ),
  ).toEqual({
    full_name: 'Asha',
    email: 'new@example.com',
    mobile_number: '9876543210',
    alternate_number: null,
    whatsapp_number: '9123456789',
  });
});

test('parseBirth reads both stored forms', () => {
  expect(parseBirth('2000-04-04 10:30 AM')).toEqual({
    date: '2000-04-04',
    hour: '10',
    minute: '30',
    period: 'AM',
  });
  expect(parseBirth('2000-04-04 22:05:00')).toEqual({
    date: '2000-04-04',
    hour: '10',
    minute: '05',
    period: 'PM',
  });
  expect(parseBirth('2000-04-04 00:15:00').hour).toBe('12');
  expect(parseBirth('2000-04-04')).toEqual({
    date: '2000-04-04',
    hour: '',
    minute: '',
    period: '',
  });
  expect(parseBirth(null).date).toBe('');
});

test('withCurrent keeps a stored value that is not offered', () => {
  expect(withCurrent(['A', 'B'], 'B')).toEqual(['A', 'B']);
  expect(withCurrent(['A'], 'Z')).toEqual(['A', 'Z']);
  expect(withCurrent(['A'], '')).toEqual(['A']);
  expect(heightChoices([{ value: '5.7', label: '5 ft 7 in' }], '5.11')).toEqual(
    [
      { value: '5.7', label: '5 ft 7 in' },
      { value: '5.11', label: '5 ft 11 in' },
    ],
  );
  expect(minuteChoices('32')).toContain('32');
  expect(minuteChoices('30')).toHaveLength(12);
});

test('children follow the marital status', () => {
  expect(childrenEditable('Never Married')).toBe(false);
  expect(childrenEditable('')).toBe(false);
  expect(childrenEditable('Divorced')).toBe(true);
  expect(
    withMaritalStatus({ no_of_child: '2' }, 'Never Married').no_of_child,
  ).toBe('0');
  expect(withMaritalStatus({ no_of_child: '2' }, 'Widowed').no_of_child).toBe(
    '2',
  );
});

describe('personal form', () => {
  const today = new Date(2026, 11, 12);
  const original = personalForm({
    gender: 'Male',
    birth_date_time: '2000-04-04 10:30 AM',
    height: '5.11',
    marital_status: 'Divorced',
    no_of_child: 1,
    blood_group: null,
  });

  test('nothing changed: no errors and an empty payload', () => {
    expect(validatePersonal(original, original, today)).toEqual({});
    expect(personalPayload(original, original)).toEqual({});
  });

  test('checks the birth date, time and children when changed', () => {
    expect(
      validatePersonal(
        {
          ...original,
          birth_date: '2010-01-01',
          birth_minute: '',
          no_of_child: '25',
        },
        original,
        today,
      ),
    ).toEqual({
      birth_date_time: 'You must be at least 18 years old.',
      birth_time: 'Choose the full time of birth.',
      no_of_child: 'Enter a number from 0 to 20.',
    });
  });

  test('sends only changes, the birth as one value, empty as null', () => {
    expect(
      personalPayload(
        {
          ...original,
          birth_date: '1999-01-02',
          birth_period: 'PM',
          blood_group: 'O+',
          height: '',
          no_of_child: '',
        },
        original,
      ),
    ).toEqual({
      birth_date_time: '1999-01-02 10:30 PM',
      height: null,
      blood_group: 'O+',
      no_of_child: null,
    });
    expect(
      personalPayload({ ...original, no_of_child: '3' }, original),
    ).toEqual({ no_of_child: 3 });
  });
});

describe('religion form', () => {
  const castes = [
    { name: 'Rajput', religion: 'Hindu' },
    { name: 'Brahmin', religion: 'Hindu' },
    { name: 'Jat Sikh', religion: 'Sikh' },
  ];
  const original = religionForm({
    religion: 'Hindu',
    cast: 'Old Spelling',
    mother_tongue: 'Hindi',
    manglik: 'No',
    sub_cast: null,
  });

  test("offers the religion's castes, plus the stored one for its religion", () => {
    expect(casteChoices(castes, 'Hindu', original)).toEqual([
      'Rajput',
      'Brahmin',
      'Old Spelling',
    ]);
    expect(casteChoices(castes, 'Sikh', original)).toEqual(['Jat Sikh']);
    // No castes linked to a religion: all of them.
    expect(casteChoices(castes, 'Jain', original)).toHaveLength(3);
  });

  test('a new religion clears a caste it does not offer', () => {
    const form = { ...original, cast: 'Rajput' };
    expect(withReligion(form, 'Sikh', castes, original).cast).toBe('');
    expect(withReligion(form, 'Hindu', castes, original).cast).toBe('Rajput');
  });

  test('sends only changes, empty as null', () => {
    expect(religionPayload(original, original)).toEqual({});
    expect(
      religionPayload(
        { ...original, cast: 'Rajput', gotra: ' Kashyap ', manglik: '' },
        original,
      ),
    ).toEqual({ cast: 'Rajput', gotra: 'Kashyap', manglik: null });
  });
});

test('list values stay exactly as stored; text is trimmed', () => {
  expect(stored(' B.Tech ')).toBe(' B.Tech ');
  expect(stored('null')).toBe('');
  expect(stored(null)).toBe('');
  const original = { a: ' x ', b: ' B.Tech ' };
  expect(
    changedFields({ a: 'x', b: ' B.Tech ' }, original, {
      text: ['a'],
      lists: ['b'],
    }),
  ).toEqual({});
  expect(
    changedFields({ a: '', b: 'M.A. ' }, original, {
      text: ['a'],
      lists: ['b'],
    }),
  ).toEqual({ a: null, b: 'M.A. ' });
});

describe('career form', () => {
  const original = careerForm({
    education: ' B.Tech ',
    occupation: 'Teacher',
    designation: ' Lead ',
    about_my_career: null,
  });

  test('reads lists as stored and text trimmed', () => {
    expect(original.education).toBe(' B.Tech ');
    expect(original.designation).toBe('Lead');
    expect(original.about_my_career).toBe('');
  });

  test('sends only changes', () => {
    expect(careerPayload(original, original)).toEqual({});
    expect(
      careerPayload(
        {
          ...original,
          occupation: 'Engineer ',
          about_my_career: ' Builds bridges. ',
          designation: '',
        },
        original,
      ),
    ).toEqual({
      occupation: 'Engineer ',
      about_my_career: 'Builds bridges.',
      designation: null,
    });
  });
});
