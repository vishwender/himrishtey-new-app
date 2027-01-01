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
  missingByForm,
  optionalByForm,
  validateLifestyle,
  firstFieldErrors,
  isEditReady,
  validateBasic,
  locationForm,
  locationPayload,
  placeId,
  placesWithCurrent,
  withCountry,
  withState,
  familyForm,
  familyPayload,
  marriedChoices,
  validateFamily,
  withSiblingTotal,
  lifestyleForm,
  lifestylePayload,
  multiChoices,
  partnerCasteChoices,
  partnerForm,
  partnerHeightChoices,
  partnerHeightValue,
  partnerPayload,
  pickedValues,
  validatePartner,
  withAny,
  withPartnerCountry,
} from '../src/screens/profile/edit/editProfileForm';

const member = {
  full_name: ' Asha ',
  email: 'asha@example.com',
  mobile_number: '+91 98765 43210',
  alternate_number: null,
  whatsapp_number: 'null',
};

test('the hub lists My Photos and the eight forms', () => {
  expect(EDIT_SECTIONS).toHaveLength(9);
  expect(EDIT_SECTIONS.filter(s => s.route).map(s => s.route)).toEqual([
    'MyPhotos',
    'EditBasic',
    'EditPersonal',
    'EditReligion',
    'EditEducationCareer',
    'EditLocation',
    'EditFamily',
    'EditLifestyle',
    'EditPartnerPreferences',
  ]);
  expect(isEditReady('EditBasic')).toBe(true);
  expect(isEditReady('EditPhotos')).toBe(false);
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
    profile_created_for: '',
  });
});

test('basicPayload sends profile created for exactly, when changed', () => {
  const original = basicForm({ ...member, profile_created_for: 'Son ' });
  expect(original.profile_created_for).toBe('Son ');
  expect(basicPayload(original, original)).toEqual({ full_name: 'Asha' });
  expect(
    basicPayload({ ...original, profile_created_for: 'Self' }, original),
  ).toEqual({ full_name: 'Asha', profile_created_for: 'Self' });
});

test('missingByForm places missing completion fields under their form', () => {
  expect(missingByForm({})).toEqual({});
  expect(
    missingByForm({
      profile_completion_sections: [
        { key: 'astro', missing: ['manglik', 'birth_place'] },
        { key: 'basic-info', missing: ['about_me', 'profile_created_for'] },
        {
          key: 'preferences',
          missing: ['partner_age_from', 'partner_age_to', 'about_my_partner'],
        },
        { key: 'new', missing: ['about_my_career'] },
        { key: 'contact', missing: [] },
        { key: 'photo', missing: ['photo'] },
      ],
    }),
  ).toEqual({
    photos: ['Profile photo'],
    religion: ['Manglik'],
    personal: ['Place of birth'],
    lifestyle: ['About me'],
    basic: ['Profile created for'],
    partner: ['Age', 'About my partner'],
    other: ['About my career'],
  });
});

test('optionalByForm lists empty fields the completion does not count', () => {
  expect(optionalByForm(null)).toEqual({});
  // Not sent by the profile: unknown, so not listed.
  expect(optionalByForm({ id: 1 })).toEqual({});
  expect(optionalByForm({ designation: ' ', about_my_career: null })).toEqual({
    career: ['Designation', 'About my career'],
  });
  expect(
    optionalByForm({ designation: 'Engineer', about_my_career: '' }),
  ).toEqual({ career: ['About my career'] });
  expect(
    optionalByForm({ designation: 'Engineer', about_my_career: 'Ten years.' }),
  ).toEqual({});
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

test('basicPayload sends email and the numbers only when changed', () => {
  const original = basicForm(member);
  // Unchanged empty numbers are not sent: null fails NOT NULL columns.
  expect(basicPayload(original, original)).toEqual({ full_name: 'Asha' });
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
    whatsapp_number: '9123456789',
  });
  // A number the member cleared is sent as null.
  const withNumber = { ...original, alternate_number: '9876500000' };
  expect(
    basicPayload({ ...withNumber, alternate_number: ' ' }, withNumber),
  ).toEqual({ full_name: 'Asha', alternate_number: null });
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

describe('location form', () => {
  const places = [
    { id: 1, name: 'Himachal Pradesh' },
    { id: 2, name: 'Punjab' },
  ];

  test('reads the profile as strings', () => {
    expect(
      locationForm({
        country_living_in: 'India',
        state_living_in: 'Himachal Pradesh',
        city_living_in: null,
        native_place: 'Palampur',
      }),
    ).toEqual({
      country_living_in: 'India',
      state_living_in: 'Himachal Pradesh',
      city_living_in: '',
      address_living_in: '',
      native_place: 'Palampur',
    });
  });

  test('placeId matches names ignoring case and spaces', () => {
    expect(placeId(places, ' himachal pradesh ')).toBe(1);
    expect(placeId(places, 'Delhi')).toBeNull();
    expect(placeId(places, '')).toBeNull();
    expect(placeId(null, 'Punjab')).toBeNull();
  });

  test('placesWithCurrent keeps a stored place the list lacks', () => {
    expect(placesWithCurrent(places, 'Punjab')).toBe(places);
    expect(placesWithCurrent(places, 'Delhi')).toEqual([
      ...places,
      { id: null, name: 'Delhi' },
    ]);
    expect(placesWithCurrent([], 'Delhi')).toEqual([]);
    expect(placesWithCurrent(null, 'Delhi')).toBeNull();
  });

  test('a new country clears state and city; a new state clears city', () => {
    const form = {
      country_living_in: 'India',
      state_living_in: 'Punjab',
      city_living_in: 'Ludhiana',
    };
    expect(withCountry(form, 'Canada')).toEqual({
      country_living_in: 'Canada',
      state_living_in: '',
      city_living_in: '',
    });
    expect(withState(form, 'Himachal Pradesh')).toEqual({
      ...form,
      state_living_in: 'Himachal Pradesh',
      city_living_in: '',
    });
  });

  test('sends only the changed fields, trimmed, empty as null', () => {
    const original = locationForm({
      country_living_in: 'India',
      state_living_in: 'Punjab',
      city_living_in: 'Ludhiana',
      address_living_in: 'House 1',
      native_place: 'Una ',
    });
    expect(locationPayload(original, original)).toEqual({});
    expect(
      locationPayload(
        {
          ...original,
          city_living_in: ' Jalandhar ',
          address_living_in: '',
          native_place: 'Una',
        },
        original,
      ),
    ).toEqual({ city_living_in: 'Jalandhar', address_living_in: null });
  });
});

describe('family form', () => {
  const original = familyForm({
    family_type: 'Nuclear',
    family_status: ' Middle Class',
    father_name: 'Ram ',
    no_of_brothers: 2,
    married_brothers: '1',
    no_of_sisters: '5+',
    married_sisters: '-1',
  });

  test('reads the profile as strings, lists as stored', () => {
    expect(original).toEqual({
      father_name: 'Ram',
      father_occupation: '',
      mother_name: '',
      mother_occupation: '',
      family_income: '',
      about_family: '',
      family_type: 'Nuclear',
      family_status: ' Middle Class',
      no_of_brothers: '2',
      married_brothers: '1',
      no_of_sisters: '5+',
      married_sisters: '-1',
    });
  });

  test('married choices go up to the total, keeping the current value', () => {
    expect(marriedChoices('2', '1')).toEqual(['0', '1', '2']);
    expect(marriedChoices('0', '')).toEqual(['0']);
    expect(marriedChoices('5+', '-1')).toHaveLength(22);
    expect(marriedChoices('', '')).toHaveLength(21);
  });

  test('a lower total lowers the married count', () => {
    expect(
      withSiblingTotal(original, 'no_of_brothers', '0').married_brothers,
    ).toBe('0');
    expect(
      withSiblingTotal(original, 'no_of_brothers', '3').married_brothers,
    ).toBe('1');
    expect(
      withSiblingTotal(original, 'no_of_sisters', '1').married_sisters,
    ).toBe('-1');
  });

  test('checks only changed pairs', () => {
    expect(validateFamily(original, original)).toEqual({});
    expect(
      validateFamily({ ...original, married_brothers: '3' }, original),
    ).toEqual({
      married_brothers: 'Cannot be more than the number of brothers.',
    });
    expect(
      validateFamily({ ...original, no_of_sisters: '2' }, original),
    ).toEqual({});
  });

  test('sends only the changes, counts as numbers, empty as null', () => {
    expect(familyPayload(original, original)).toEqual({});
    expect(
      familyPayload(
        {
          ...original,
          family_status: 'Rich',
          father_name: ' Ram',
          mother_name: ' Sita ',
          no_of_sisters: '2',
          married_sisters: '',
        },
        original,
      ),
    ).toEqual({
      family_status: 'Rich',
      mother_name: 'Sita',
      no_of_sisters: 2,
      married_sisters: null,
    });
  });
});

describe('lifestyle form', () => {
  const original = lifestyleForm({
    about_me: ' Hello ',
    diet: 'Veg & Non Veg ',
    is_drinking: 'No',
    is_smoking: null,
  });

  test('reads text trimmed and choices as stored', () => {
    expect(original).toEqual({
      about_me: 'Hello',
      has_disability: '',
      any_disability: '',
      diet: 'Veg & Non Veg ',
      is_drinking: 'No',
      is_smoking: '',
    });
  });

  test('sends only the changes, empty as null', () => {
    expect(lifestylePayload(original, original)).toEqual({});
    expect(
      lifestylePayload(
        { ...original, about_me: '', diet: 'Veg', is_smoking: 'No' },
        original,
      ),
    ).toEqual({ about_me: null, diet: 'Veg', is_smoking: 'No' });
  });

  test('disability is No, or Yes with a description', () => {
    const read = value =>
      lifestyleForm({ any_disability: value }) &&
      (({ has_disability, any_disability }) => ({
        has_disability,
        any_disability,
      }))(lifestyleForm({ any_disability: value }));
    expect(read('No')).toEqual({ has_disability: 'No', any_disability: '' });
    expect(read('None')).toEqual({ has_disability: 'No', any_disability: '' });
    expect(read('Yes')).toEqual({ has_disability: 'Yes', any_disability: '' });
    expect(read('low vision ')).toEqual({
      has_disability: 'Yes',
      any_disability: 'low vision',
    });

    // A legacy 'None' shown as No is not rewritten unless changed.
    const none = lifestyleForm({ any_disability: 'None' });
    expect(lifestylePayload(none, none)).toEqual({});
    expect(
      lifestylePayload({ ...original, has_disability: 'No' }, original),
    ).toEqual({ any_disability: 'No' });
    expect(
      lifestylePayload(
        { ...original, has_disability: 'Yes', any_disability: ' Leg ' },
        original,
      ),
    ).toEqual({ any_disability: 'Leg' });

    // Yes needs a description.
    expect(
      validateLifestyle({ ...original, has_disability: 'Yes' }, original),
    ).toEqual({ any_disability: 'Describe the disability, or choose No.' });
    expect(
      validateLifestyle(
        { ...original, has_disability: 'Yes', any_disability: 'Leg' },
        original,
      ),
    ).toEqual({});
    expect(
      validateLifestyle({ ...original, has_disability: 'No' }, original),
    ).toEqual({});
  });
});

describe('partner preferences form', () => {
  const options = {
    marital_statuses: ['Never Married', 'Widow', 'Divorcee', 'Any'],
    religions: ['Hindu', 'Sikh'],
    castes: [
      { name: 'Rajput', religion: 'Hindu' },
      { name: 'Brahmin', religion: 'Hindu' },
      { name: 'Jat Sikh', religion: 'Sikh' },
    ],
    mother_tongues: ['Hindi', ' Himachali/Pahari'],
    educations: ['M.A.', 'B.A.'],
    employed_in: ['Private', 'Govt Job'],
    heights: [
      { value: '5', label: '5 ft' },
      { value: '5.2', label: '5 ft 2 in' },
      { value: '5.10', label: '5 ft 10 in' },
    ],
    annual_incomes: ['1 Lakh', '2 Lakh', '5 Lakh'],
  };
  const partnerMember = {
    looking_for: 'Widow,Divorcee',
    partner_religion: 'hindu, Sikh',
    partner_cast: 'Rajput,Old Caste',
    partner_mothertongue: 'Hindi, Himachali/Pahari',
    partner_education: 'Select Option',
    partner_occupation: null,
    partner_age_from: '18.0',
    partner_age_to: '0',
    partner_height_from: '5.0',
    partner_height_to: '5.10',
    partner_annual_income_from: '1 lakh',
    partner_annual_income_to: '1.0',
    is_partner_manglik: 'Any',
    horoscope_needed: '0',
    partner_country: 'India',
    about_my_partner: ' Kind ',
  };
  const original = partnerForm(partnerMember, options);

  test('pickedValues matches list values and keeps others', () => {
    expect(pickedValues('hindu, Sikh ,', ['Hindu', 'Sikh'])).toEqual([
      'Hindu',
      'Sikh',
    ]);
    expect(pickedValues('Select Option', ['Hindu'])).toEqual([]);
    expect(pickedValues('X,X', [])).toEqual(['X']);
  });

  test('withAny and multiChoices', () => {
    expect(withAny(['Hindu'])).toEqual(['Any', 'Hindu']);
    expect(withAny(['any', 'Hindu'])).toEqual(['any', 'Hindu']);
    // A list's own Any moves to the front, unchanged.
    expect(withAny(['Never Married', 'Widow', 'Any'])).toEqual([
      'Any',
      'Never Married',
      'Widow',
    ]);
    expect(withAny([{ value: 'B.A.' }, { value: 'Any ' }])).toEqual([
      { value: 'Any ' },
      { value: 'B.A.' },
    ]);
    expect(multiChoices(['A', 'B'], ['B', 'C'])).toEqual(['A', 'B', 'C']);
  });

  test('castes follow the picked religions', () => {
    expect(partnerCasteChoices(options.castes, ['Sikh'])).toEqual([
      'Any',
      'Jat Sikh',
    ]);
    expect(partnerCasteChoices(options.castes, ['Any'])).toHaveLength(4);
    expect(partnerCasteChoices(options.castes, [])).toHaveLength(4);
  });

  test('partner heights in any stored form match the list', () => {
    expect(partnerHeightValue('5.0', options.heights)).toBe('5');
    expect(partnerHeightValue('5 ft 2 in', options.heights)).toBe('5.2');
    expect(partnerHeightValue('0', options.heights)).toBe('');
    expect(partnerHeightValue('6.3', options.heights)).toBe('6.3');
  });

  test('fills in the two heights read together', () => {
    const heights = ['5', '5.5', '5.6', '5.10', '6', '7'].map(value => ({
      value,
      label: value,
    }));
    const filled = (from, to) => {
      const form = partnerForm(
        { partner_height_from: from, partner_height_to: to },
        { heights },
      );
      return [form.partner_height_from, form.partner_height_to];
    };
    expect(filled(5.6, 6)).toEqual(['5.6', '6']);
    expect(filled(5.5, 5.1)).toEqual(['5.5', '5.10']);
    expect(filled(5.6, 7)).toEqual(['5.6', '7']);
    expect(filled(5.9, 5.5)).toEqual(['5.5', '5.9']); // 5.9 is not listed
    expect(filled(null, 0)).toEqual(['', '']);
    // Too tall to be offered, but shown as 7 ft when stored.
    expect(partnerHeightChoices(heights, '7').at(-1)).toEqual({
      value: '7',
      label: '7 ft',
    });
  });

  test('reads the profile, matching stored values to the lists', () => {
    expect(original).toMatchObject({
      looking_for: ['Widow', 'Divorcee'],
      partner_religion: ['Hindu', 'Sikh'],
      partner_cast: ['Rajput', 'Old Caste'],
      partner_mothertongue: ['Hindi', ' Himachali/Pahari'],
      partner_education: [],
      partner_occupation: [],
      partner_age_from: '18',
      partner_age_to: '',
      partner_height_from: '5',
      partner_height_to: '5.10',
      partner_annual_income_from: '1 Lakh',
      partner_annual_income_to: '1.0',
      is_partner_manglik: 'Any',
      horoscope_needed: '0',
      partner_country: 'India',
      partner_state: '',
      about_my_partner: 'Kind',
    });
  });

  test('a new country clears the state and city', () => {
    expect(
      withPartnerCountry(
        {
          partner_country: 'India',
          partner_state: 'Punjab',
          partner_city: 'X',
        },
        'Canada',
      ),
    ).toEqual({
      partner_country: 'Canada',
      partner_state: '',
      partner_city: '',
    });
  });

  test('checks the order of changed ranges only', () => {
    expect(validatePartner(original, original, options)).toEqual({});
    expect(
      validatePartner(
        {
          ...original,
          partner_age_from: '30',
          partner_age_to: '25',
          partner_height_from: '5.10',
          partner_height_to: '5.2',
          partner_annual_income_from: '5 Lakh',
          partner_annual_income_to: '2 Lakh',
        },
        original,
        options,
      ),
    ).toEqual({
      partner_age_to: 'Must not be below the minimum age.',
      partner_height_to: 'Must not be below the minimum height.',
      partner_annual_income_to: 'Must not be below the minimum income.',
    });
    expect(
      validatePartner(
        { ...original, partner_height_from: '5.2' },
        original,
        options,
      ),
    ).toEqual({});
  });

  test('heights compare in inches: 5 ft 5 in to 5 ft 10 in is valid', () => {
    const heights = [
      { value: '5', label: '5 ft 0 in' },
      { value: '5.5', label: '5 ft 5 in' },
      { value: '5.10', label: '5 ft 10 in' },
    ];
    expect(
      validatePartner(
        { ...original, partner_height_from: '5.5', partner_height_to: '5.10' },
        original,
        { ...options, heights },
      ),
    ).toEqual({});
    // A list value '5' is 5 ft; a kept stored '5' is position 5 (4 ft 10 in).
    expect(
      validatePartner(
        { ...original, partner_height_from: '5', partner_height_to: '5.10' },
        original,
        { ...options, heights: [] },
      ),
    ).toEqual({});
  });

  test('stored slider positions match the list; choices stop at 6 ft 9 in', () => {
    const heights = ['4.5', '4.6', '5.10', '6.9', '6.10', '7'].map(value => ({
      value,
      label: value,
    }));
    expect(partnerHeightValue('17', heights)).toBe('5.10');
    expect(partnerHeightValue(17, heights)).toBe('5.10');
    expect(partnerHeightChoices(heights, '').map(h => h.value)).toEqual([
      '4.6',
      '5.10',
      '6.9',
    ]);
  });

  test('sends only the changes; ranges as pairs, lists joined', () => {
    expect(partnerPayload(original, original)).toEqual({});
    expect(
      partnerPayload(
        {
          ...original,
          partner_religion: ['Hindu'],
          partner_cast: [],
          partner_age_to: '30',
          horoscope_needed: 'Yes',
          about_my_partner: 'Kind ',
        },
        original,
      ),
    ).toEqual({
      partner_religion: 'Hindu',
      partner_cast: null,
      partner_age_from: 18,
      partner_age_to: 30,
      horoscope_needed: 'Yes',
    });
    expect(
      partnerPayload({ ...original, partner_height_to: '5.2' }, original),
    ).toEqual({ partner_height_from: '5', partner_height_to: '5.2' });
  });
});
