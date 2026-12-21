import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { Animated, Linking } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  getCities,
  getRegistrationOptions,
  getStates,
} from '../src/api/optionsApi';
import { launchImageLibrary } from 'react-native-image-picker';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import {
  registerAccount,
  submitRegistrationPhoto,
  submitRegistrationStep,
} from '../src/api/registrationApi';
import SignUpScreen from '../src/screens/auth/signup/SignUpScreen';

jest.mock('../src/api/optionsApi', () => ({
  getRegistrationOptions: jest.fn(),
  getStates: jest.fn(),
  getCities: jest.fn(),
}));
jest.mock('../src/api/registrationApi', () => ({
  registerAccount: jest.fn(),
  submitRegistrationStep: jest.fn(),
  submitRegistrationPhoto: jest.fn(),
}));

const { act } = ReactTestRenderer;

const options = {
  profile_created_for: [{ value: 'Self', label: 'Self' }],
  genders: ['Male', 'Female'],
  heights: [{ value: '5.8', label: '5 ft 8 in' }],
  religions: ['Hindu', 'Sikh'],
  castes: [
    { name: 'Rajput', religion: 'Hindu' },
    { name: 'Jat', religion: 'Sikh' },
  ],
  marital_statuses: ['Never Married'],
  mother_tongues: ['Hindi'],
  educations: [' B.Tech'],
  employed_in: ['Private'],
  occupations: ['Engineer'],
  annual_incomes: ['5 Lakh'],
  manglik: ['Yes', 'No'],
  horoscope_needed: ['Yes', 'No'],
  countries: [{ id: 1, name: 'India' }],
};

let mounted;
beforeEach(() => {
  // Finish animations at once: Jest cannot run the dropdown sheet's native
  // close animation, which would leave closed sheets (and their options) on
  // screen.
  // The topi's loop cannot run the stand-in below.
  jest
    .spyOn(Animated, 'loop')
    .mockReturnValue({ start: () => {}, stop: () => {} });
  jest.spyOn(Animated, 'timing').mockImplementation((value, config) => ({
    start: callback => {
      value.setValue(config.toValue);
      callback?.({ finished: true });
    },
    stop: () => {},
    reset: () => {},
  }));
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
  jest.restoreAllMocks();
});

async function renderScreen() {
  const navigation = { navigate: jest.fn(), popTo: jest.fn() };
  await act(async () => {
    mounted = ReactTestRenderer.create(
      <SafeAreaProvider>
        <SignUpScreen navigation={navigation} />
      </SafeAreaProvider>,
    );
  });
  const root = mounted.root;
  const flush = () => act(async () => {});
  const texts = () =>
    root
      .findAll(n => n.type === 'Text')
      .map(n => [].concat(n.props.children).join(''));
  const type = (label, value) =>
    act(async () =>
      root
        .find(
          n => n.type === 'TextInput' && n.props.accessibilityLabel === label,
        )
        .props.onChangeText(value),
    );
  const pressable = match =>
    root.find(
      n =>
        typeof n.props.onPress === 'function' &&
        n.props.accessibilityRole === 'button' &&
        match(n),
    );
  const hasText = (n, text) =>
    n.findAll(
      t => t.type === 'Text' && [].concat(t.props.children).join('') === text,
    ).length > 0;
  const choose = async (label, optionLabel) => {
    await act(async () =>
      pressable(n => n.props.accessibilityLabel === label).props.onPress(),
    );
    await act(async () =>
      pressable(
        n =>
          n.props.accessibilityLabel === undefined && hasText(n, optionLabel),
      ).props.onPress(),
    );
    await flush();
  };
  const press = title =>
    act(async () =>
      pressable(
        n => hasText(n, title) && n.props.accessibilityLabel === undefined,
      ).props.onPress(),
    );
  const tick = () =>
    act(async () => {
      const box = root.find(
        n =>
          n.props.accessibilityRole === 'checkbox' &&
          typeof n.props.onPress === 'function',
      );
      box.props.onPress();
    });
  // Taps a pill in an AppChipGroup, found by the group's label.
  const pick = (groupLabel, optionLabel) =>
    act(async () => {
      const group = root.find(
        n =>
          n.props.accessibilityRole === 'radiogroup' &&
          n.props.accessibilityLabel === groupLabel,
      );
      group
        .find(
          n =>
            n.props.accessibilityRole === 'radio' &&
            n.props.accessibilityLabel === optionLabel &&
            typeof n.props.onPress === 'function',
        )
        .props.onPress();
    });
  // Opens the date field and "picks" a date in the mocked native dialog.
  const pickDate = (label, date) =>
    act(async () => {
      root
        .find(
          n =>
            typeof n.props.onPress === 'function' &&
            String(n.props.accessibilityLabel).startsWith(`${label},`),
        )
        .props.onPress();
      const { calls } = DateTimePickerAndroid.open.mock;
      calls[calls.length - 1][0].onChange({ type: 'set' }, date);
    });
  return {
    navigation,
    texts,
    type,
    choose,
    pick,
    pickDate,
    press,
    tick,
    flush,
  };
}

async function fillAccount(s) {
  await s.pick('Profile created for', 'Self');
  await s.type('Full name', 'Asha Sharma');
  await s.pick('Gender', 'Female');
  await s.pickDate('Date of birth', new Date(1998, 0, 15));
  await s.type('Mobile number', '9876543210');
  await s.type('Email', 'asha@example.com');
  await s.type('Password', 'secret123');
  await s.type('Confirm password', 'secret123');
  await s.tick();
}

const photo = {
  uri: 'file:///photo.jpg',
  type: 'image/jpeg',
  fileName: 'photo.jpg',
  fileSize: 300000,
};

// Steps 1-4 with valid answers, ending on the photo step.
async function reachPhotoStep(s) {
  await fillAccount(s);
  await s.press('Create Account');
  await s.choose('Hour', '07');
  await s.choose('Min', '30');
  await s.choose('AM/PM', 'AM');
  await s.choose('Height', '5 ft 8 in');
  await s.choose('State', 'Himachal Pradesh');
  await s.choose('City', 'Mandi');
  await s.press('Continue');
  await s.choose('Highest education', 'B.Tech');
  await s.choose('Employed in', 'Private');
  await s.choose('Occupation', 'Engineer');
  await s.choose('Annual income', '5 Lakh');
  await s.press('Continue');
  await s.choose('Marital status', 'Never Married');
  await s.choose('Mother tongue', 'Hindi');
  await s.choose('Religion', 'Hindu');
  await s.choose('Caste', 'Rajput');
  await s.choose('Manglik', 'No');
  await s.choose('Horoscope needed', 'No');
  await s.press('Continue');
}

beforeEach(() => {
  jest.clearAllMocks();
  submitRegistrationPhoto.mockResolvedValue({});
  getRegistrationOptions.mockResolvedValue(options);
  getStates.mockResolvedValue([{ id: 4006, name: 'Himachal Pradesh' }]);
  getCities.mockResolvedValue([{ id: 9, name: 'Mandi' }]);
  registerAccount.mockResolvedValue({
    member: { id: 77, profile_id: 'HIM20001' },
    registration_token: 'tok',
  });
  submitRegistrationStep.mockResolvedValue({});
});

test('completes all four steps with the registration token', async () => {
  const s = await renderScreen();

  await fillAccount(s);
  await s.press('Create Account');
  expect(registerAccount).toHaveBeenCalledWith(
    expect.objectContaining({
      full_name: 'Asha Sharma',
      birth_date_time: '1998-01-15',
      gender: 'Female',
    }),
  );
  expect(s.texts()).toContain('Birth and location');

  await s.choose('Hour', '07');
  await s.choose('Min', '30');
  await s.choose('AM/PM', 'AM');
  await s.choose('Height', '5 ft 8 in');
  expect(getStates).toHaveBeenCalledWith(1); // India preselected
  await s.choose('State', 'Himachal Pradesh');
  expect(getCities).toHaveBeenCalledWith(4006);
  await s.choose('City', 'Mandi');
  await s.press('Continue');
  expect(submitRegistrationStep).toHaveBeenLastCalledWith(2, 77, 'tok', {
    birth_time: '07:30 AM',
    height: '5.8',
    country_living_in: 'India',
    state_living_in: 'Himachal Pradesh',
    city_living_in: 'Mandi',
  });

  await s.choose('Highest education', 'B.Tech');
  await s.choose('Employed in', 'Private');
  await s.choose('Occupation', 'Engineer');
  await s.choose('Annual income', '5 Lakh');
  await s.press('Continue');
  expect(submitRegistrationStep).toHaveBeenLastCalledWith(
    3,
    77,
    'tok',
    expect.objectContaining({ education: ' B.Tech' }),
  );

  await s.choose('Marital status', 'Never Married');
  await s.choose('Mother tongue', 'Hindi');
  await s.choose('Religion', 'Sikh');
  await s.choose('Caste', 'Jat');
  await s.choose('Manglik', 'No');
  await s.choose('Horoscope needed', 'Yes');
  await s.press('Continue');
  expect(submitRegistrationStep).toHaveBeenLastCalledWith(
    4,
    77,
    'tok',
    expect.objectContaining({ religion: 'Sikh', cast: 'Jat' }),
  );

  expect(s.texts()).toContain('Add a profile photo');
  launchImageLibrary.mockResolvedValueOnce({ assets: [photo] });
  await s.press('Choose from Gallery');
  await s.press('Upload and Finish');
  expect(submitRegistrationPhoto).toHaveBeenCalledWith(77, 'tok', photo);

  expect(s.texts()).toContain('Your profile is ready');
  expect(s.texts().join(' ')).toContain('HIM20001');
  await s.press('Log in');
  expect(s.navigation.popTo).toHaveBeenCalledWith('Login');
});

test('does not call the API when step 1 is incomplete', async () => {
  const s = await renderScreen();
  await s.press('Create Account');
  expect(registerAccount).not.toHaveBeenCalled();
  expect(s.texts()).toContain('Please check the highlighted fields.');
});

test('the terms link opens the website without ticking the box', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
  const s = await renderScreen();
  const root = mounted.root;
  const link = root.find(
    n =>
      n.props.accessibilityRole === 'link' &&
      n.props.accessibilityLabel === 'Terms & Conditions' &&
      typeof n.props.onPress === 'function',
  );
  await ReactTestRenderer.act(async () => link.props.onPress());
  expect(open).toHaveBeenCalledWith(
    'https://himrishtey.com/terms-and-conditions',
  );
  const box = root.find(
    n =>
      n.props.accessibilityRole === 'checkbox' &&
      typeof n.props.onPress === 'function',
  );
  expect(box.props.accessibilityState).toEqual({ checked: false });
  expect(s.texts()).toContain('Terms & Conditions');
  open.mockRestore();
});

test('shows a duplicate mobile number under its field', async () => {
  const message = 'An account with this mobile number already exists.';
  registerAccount.mockRejectedValue({
    message,
    fieldErrors: { mobile_number: [message] },
  });
  const s = await renderScreen();
  await fillAccount(s);
  await s.press('Create Account');
  // Once: under the field, not above the button too.
  expect(s.texts().filter(t => t === message)).toHaveLength(1);
  expect(s.texts()).toContain('Please check the highlighted fields.');
  expect(s.texts()).toContain('Create your account');
  await s.type('Mobile number', '9876543211');
  expect(s.texts()).not.toContain(message);
});

test('shows a server error about the whole form above the button', async () => {
  registerAccount.mockRejectedValue({
    message: 'Unable to reach the server.',
    fieldErrors: {},
  });
  const s = await renderScreen();
  await fillAccount(s);
  await s.press('Create Account');
  expect(s.texts()).toContain('Unable to reach the server.');
});

test('choosing a date or time of birth clears its error', async () => {
  const s = await renderScreen();
  await s.press('Create Account');
  expect(s.texts()).toContain('Choose the date of birth.');
  await s.pickDate('Date of birth', new Date(1998, 0, 15));
  expect(s.texts()).not.toContain('Choose the date of birth.');

  await fillAccount(s);
  await s.press('Create Account');
  await s.press('Continue');
  expect(s.texts()).toContain('Choose the time of birth.');
  await s.choose('Hour', '07');
  expect(s.texts()).not.toContain('Choose the time of birth.');
});

test('offers a retry when options fail to load', async () => {
  getRegistrationOptions.mockRejectedValueOnce({
    message: 'Unable to reach the server.',
  });
  const s = await renderScreen();
  expect(s.texts()).toContain('Unable to reach the server.');
  await s.press('Retry');
  expect(s.texts()).toContain('Create your account');
});

test('the photo can be skipped', async () => {
  const s = await renderScreen();
  await reachPhotoStep(s);
  await s.press('Skip for Now');
  expect(submitRegistrationPhoto).toHaveBeenCalledWith(77, 'tok', null);
  expect(s.texts().join(' ')).toContain(
    'You can add a photo from your profile.',
  );
});

test('a photo over 5 MB is rejected before upload', async () => {
  const s = await renderScreen();
  await reachPhotoStep(s);
  launchImageLibrary.mockResolvedValueOnce({
    assets: [{ ...photo, fileSize: 6 * 1024 * 1024 }],
  });
  await s.press('Choose from Gallery');
  expect(s.texts()).toContain(
    'That photo is larger than 5 MB. Choose a smaller one.',
  );
  expect(s.texts()).toContain('Skip for Now');
  expect(submitRegistrationPhoto).not.toHaveBeenCalled();
});
