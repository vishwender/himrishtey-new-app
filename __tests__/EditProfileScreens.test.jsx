import React from 'react';
import { AccessibilityInfo, Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';

import { queryKeys } from '../src/query/keys';
import createTestQueryClient from '../jest/queryClient';

import { getCurrentMember } from '../src/api/authApi';
import {
  getCities,
  getRegistrationOptions,
  getStates,
} from '../src/api/optionsApi';
import {
  updateBasicProfile,
  updatePersonalProfile,
  updateReligionProfile,
  updateEducationCareerProfile,
  updateLocationProfile,
  updateFamilyProfile,
  updateLifestyleProfile,
  updatePartnerPreferencesProfile,
} from '../src/api/profileApi';
import EditBasicScreen from '../src/screens/profile/edit/EditBasicScreen';
import EditPersonalScreen from '../src/screens/profile/edit/EditPersonalScreen';
import EditProfileScreen, {
  ROW_OPEN_DELAY,
} from '../src/screens/profile/edit/EditProfileScreen';
import EditReligionScreen from '../src/screens/profile/edit/EditReligionScreen';
import EditEducationCareerScreen from '../src/screens/profile/edit/EditEducationCareerScreen';
import EditLocationScreen from '../src/screens/profile/edit/EditLocationScreen';
import EditFamilyScreen from '../src/screens/profile/edit/EditFamilyScreen';
import EditLifestyleScreen from '../src/screens/profile/edit/EditLifestyleScreen';
import EditPartnerPreferencesScreen from '../src/screens/profile/edit/EditPartnerPreferencesScreen';

jest.mock('../src/api/authApi', () => ({ getCurrentMember: jest.fn() }));
jest.mock('../src/api/profileApi', () => ({
  updateBasicProfile: jest.fn(),
  updatePersonalProfile: jest.fn(),
  updateReligionProfile: jest.fn(),
  updateEducationCareerProfile: jest.fn(),
  updateLocationProfile: jest.fn(),
  updateFamilyProfile: jest.fn(),
  updateLifestyleProfile: jest.fn(),
  updatePartnerPreferencesProfile: jest.fn(),
}));
jest.mock('../src/api/optionsApi', () => ({
  getRegistrationOptions: jest.fn(),
  getStates: jest.fn(),
  getCities: jest.fn(),
}));

const mockUser = { id: 1, profile_id: 'HR1', profile_completed: 40 };
const mockUpdateUser = jest.fn();
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, updateUser: mockUpdateUser }),
}));

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
jest.mock('@react-navigation/native', () => {
  const { useEffect } = require('react');
  return {
    useNavigation: () => ({ navigate: mockNavigate, goBack: mockGoBack }),
    useFocusEffect: effect => useEffect(effect, [effect]),
  };
});

const { act } = ReactTestRenderer;

const fresh = {
  ...mockUser,
  profile_completed: 78,
  full_name: 'Asha',
  email: 'asha@example.com',
  mobile_number: '9876543210',
  alternate_number: null,
  whatsapp_number: '',
};

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  // Remove animations on: a hub row opens its form at once, without waiting
  // for its icon's animation (tested on its own below).
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
  getCurrentMember.mockResolvedValue(fresh);
  getRegistrationOptions.mockResolvedValue({
    heights: [
      { value: '5.7', label: '5 ft 7 in' },
      { value: '5.8', label: '5 ft 8 in' },
    ],
    marital_statuses: ['Never Married', 'Divorced', 'Widowed', 'Any'],
    religions: ['Hindu', 'Sikh'],
    castes: [
      { name: 'Rajput', religion: 'Hindu' },
      { name: 'Jat Sikh', religion: 'Sikh' },
    ],
    mother_tongues: ['Hindi', 'Punjabi'],
    manglik: ['Yes', 'No'],
    educations: [' B.Tech ', 'M.A.'],
    employed_in: ['Private', 'Government'],
    occupations: ['Teacher', 'Engineer'],
    annual_incomes: ['2-4 Lakh', '4-6 Lakh'],
    countries: [
      { id: 101, name: 'India' },
      { id: 38, name: 'Canada' },
    ],
  });
  getStates.mockImplementation(async id =>
    id === 101
      ? [
          { id: 13, name: 'Himachal Pradesh' },
          { id: 28, name: 'Punjab' },
        ]
      : [{ id: 66, name: 'Ontario' }],
  );
  getCities.mockImplementation(async id =>
    id === 13
      ? [
          { id: 1, name: 'Kangra' },
          { id: 2, name: 'Hamirpur' },
        ]
      : [],
  );
  updatePartnerPreferencesProfile.mockResolvedValue({
    message: 'Partner preferences updated successfully.',
    member: fresh,
  });
  updateLifestyleProfile.mockResolvedValue({
    message: 'Lifestyle details updated successfully.',
    member: fresh,
  });
  updateFamilyProfile.mockResolvedValue({
    message: 'Family details updated successfully.',
    member: fresh,
  });
  updateLocationProfile.mockResolvedValue({
    message: 'Location details updated successfully.',
    member: fresh,
  });
  updateEducationCareerProfile.mockResolvedValue({
    message: 'Education and career details updated successfully.',
    member: fresh,
  });
  updateReligionProfile.mockResolvedValue({
    message: 'Religion and community details updated successfully.',
    member: fresh,
  });
  updatePersonalProfile.mockResolvedValue({
    message: 'Personal details updated successfully.',
    member: fresh,
  });
  updateBasicProfile.mockResolvedValue({
    message: 'Basic profile updated successfully.',
    member: fresh,
  });
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

// A fresh cache per test (see ActivitiesScreens.test.jsx).
const newClient = () => createTestQueryClient();

async function render(Component, client = newClient()) {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <SafeAreaProvider>
          <Component />
        </SafeAreaProvider>
      </QueryClientProvider>,
    );
  });
  mounted = renderer;
  const root = renderer.root;
  const texts = () =>
    root
      .findAll(n => n.type === 'Text')
      .map(n => [].concat(n.props.children).join(''))
      .join(' | ');
  const input = label =>
    root.find(
      n => n.type === 'TextInput' && n.props.accessibilityLabel === label,
    );
  const press = async node => act(async () => node.props.onPress());
  return { root, texts, input, press };
}

describe('EditProfile hub', () => {
  test("with animations on, a row opens its form after its icon's animation", async () => {
    AccessibilityInfo.isReduceMotionEnabled.mockResolvedValue(false);
    const screen = await render(EditProfileScreen);
    const basic = screen.root.find(
      n =>
        n.props.accessibilityLabel === 'Basic Details' &&
        typeof n.props.onPress === 'function',
    );
    jest.useFakeTimers();
    try {
      await screen.press(basic);
      await screen.press(basic);
      expect(mockNavigate).not.toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(ROW_OPEN_DELAY));
      expect(mockNavigate).toHaveBeenCalledTimes(1);
      expect(mockNavigate).toHaveBeenCalledWith('EditBasic');
    } finally {
      jest.useRealTimers();
    }
  });

  test('has no completion card and opens every form', async () => {
    const screen = await render(EditProfileScreen);
    expect(screen.texts()).not.toContain('Profile Completion');
    expect(screen.texts()).not.toContain('78%');
    expect(
      screen.root.findAll(n => n.props.accessibilityRole === 'progressbar'),
    ).toHaveLength(0);
    expect(screen.texts()).toContain(
      'Changes to each section are saved separately.',
    );

    const basic = screen.root.find(
      n =>
        n.props.accessibilityLabel === 'Basic Details' &&
        typeof n.props.onPress === 'function',
    );
    await screen.press(basic);
    expect(mockNavigate).toHaveBeenCalledWith('EditBasic');

    const soon = screen.root.findAll(
      n =>
        n.props.accessibilityRole === 'button' &&
        n.props.accessibilityHint === 'Coming soon' &&
        typeof n.props.accessibilityLabel === 'string',
    );
    expect(soon).toHaveLength(0);
  });

  test('lists what is needed for 100% and, apart, what is optional', async () => {
    getCurrentMember.mockResolvedValueOnce({
      ...fresh,
      designation: '',
      about_my_career: '',
      profile_completion_sections: [
        { key: 'education', missing: ['about_my_education'] },
      ],
    });
    const screen = await render(EditProfileScreen);
    const career = screen.root.find(
      n =>
        n.props.accessibilityLabel === 'Education & Career' &&
        typeof n.props.onPress === 'function',
    );
    expect(career.props.accessibilityHint).toContain(
      'To complete: About my education. Optional: Designation, About my career',
    );
    // "To complete:" is a bold part inside the line.
    const text = screen.texts();
    expect(text).toContain('To complete: ');
    expect(text).toContain('About my education');
    expect(text).toContain('Optional: Designation, About my career');
  });

  test('asks for a missing profile photo and opens My Photos', async () => {
    getCurrentMember.mockResolvedValueOnce({
      ...fresh,
      profile_completion_sections: [{ key: 'photo', missing: ['photo'] }],
    });
    const screen = await render(EditProfileScreen);
    const photos = screen.root.find(
      n =>
        n.props.accessibilityLabel === 'My Photos' &&
        typeof n.props.onPress === 'function',
    );
    expect(photos.props.accessibilityHint).toContain(
      'To complete: Profile photo',
    );
    await screen.press(photos);
    expect(mockNavigate).toHaveBeenCalledWith('MyPhotos');
  });

  test('lists fields no form here edits below the rows', async () => {
    getCurrentMember.mockResolvedValueOnce({
      ...fresh,
      profile_completion_sections: [{ key: 'new', missing: ['pan_number'] }],
    });
    const screen = await render(EditProfileScreen);
    expect(screen.texts()).toContain('Also needed: Pan number.');
  });
});

describe('EditBasic', () => {
  test('loads the details, saves only what is needed and goes back', async () => {
    const screen = await render(EditBasicScreen);
    expect(screen.texts()).toContain('HR1');
    expect(screen.input('Full name').props.value).toBe('Asha');

    await act(async () =>
      screen.input('Full name').props.onChangeText('Asha Devi'),
    );
    await screen.press(
      screen.root.find(
        n => n.props.title === 'Save Changes' && n.props.onPress,
      ),
    );

    // Unchanged empty numbers are not sent (null fails NOT NULL columns).
    expect(updateBasicProfile).toHaveBeenCalledWith({
      full_name: 'Asha Devi',
    });
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Profile updated',
      'Basic profile updated successfully.',
      expect.any(Array),
    );
    const ok = Alert.alert.mock.calls.at(-1)[2][0];
    ok.onPress();
    expect(mockGoBack).toHaveBeenCalled();
  });

  test('checks fields before saving and clears an error on typing', async () => {
    const screen = await render(EditBasicScreen);
    await act(async () => screen.input('Full name').props.onChangeText(' '));
    await act(async () => screen.input('Email').props.onChangeText('bad'));
    const save = screen.root.find(
      n => n.props.title === 'Save Changes' && n.props.onPress,
    );
    await screen.press(save);

    expect(updateBasicProfile).not.toHaveBeenCalled();
    expect(screen.texts()).toContain('Enter your full name.');
    expect(screen.texts()).toContain('Enter a valid email address.');

    await act(async () => screen.input('Email').props.onChangeText('a@b.co'));
    expect(screen.texts()).not.toContain('Enter a valid email address.');
  });

  test('API field errors go under the field; others above the button', async () => {
    updateBasicProfile.mockRejectedValueOnce({
      message: 'The given data was invalid.',
      fieldErrors: { email: ['The email has already been taken.'] },
    });
    const screen = await render(EditBasicScreen);
    await act(async () =>
      screen.input('Email').props.onChangeText('taken@example.com'),
    );
    const save = () =>
      screen.press(
        screen.root.find(
          n => n.props.title === 'Save Changes' && n.props.onPress,
        ),
      );
    await save();
    expect(screen.texts()).toContain('The email has already been taken.');
    expect(screen.texts()).not.toContain('The given data was invalid.');

    updateBasicProfile.mockRejectedValueOnce({ message: 'Network error' });
    await save();
    expect(screen.texts()).toContain('Network error');
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  test('a failed load offers Retry', async () => {
    getCurrentMember.mockRejectedValueOnce({ message: 'Offline' });
    const screen = await render(EditBasicScreen);
    expect(screen.texts()).toContain('Offline');
    await screen.press(
      screen.root.find(
        n => n.props.title === 'Retry' && typeof n.props.onPress === 'function',
      ),
    );
    expect(screen.input('Full name').props.value).toBe('Asha');
  });
});

describe('EditPersonal', () => {
  const personal = {
    ...fresh,
    gender: 'Female',
    birth_date_time: '2000-04-04 22:32:00',
    birth_place: 'Shimla',
    height: '5.11',
    marital_status: 'Divorced',
    no_of_child: 1,
    blood_group: 'B+',
  };
  const select = (root, label) =>
    root.find(
      n =>
        n.props.label === label &&
        typeof n.props.onChange === 'function' &&
        n.props.options,
    );

  beforeEach(() => getCurrentMember.mockResolvedValue(personal));

  test('loads the details, keeping stored values that are not offered', async () => {
    const screen = await render(EditPersonalScreen);
    const text = screen.texts();
    expect(text).toContain('Female');
    expect(text).toContain('Gender changes are not available in this form.');
    expect(screen.input('Place of birth').props.value).toBe('Shimla');
    expect(select(screen.root, 'Height').props.options).toContainEqual({
      value: '5.11',
      label: '5 ft 11 in',
    });
    const minute = screen.root.find(
      n => n.props.placeholder === 'Min' && n.props.options,
    );
    expect(minute.props.value).toBe('32');
    expect(minute.props.options).toContain('32');
    expect(
      screen.root.find(n => n.props.placeholder === 'AM/PM' && n.props.options)
        .props.value,
    ).toBe('PM');
  });

  test('with nothing changed it says so and does not save', async () => {
    const screen = await render(EditPersonalScreen);
    await screen.press(
      screen.root.find(
        n => n.props.title === 'Save Changes' && n.props.onPress,
      ),
    );
    expect(updatePersonalProfile).not.toHaveBeenCalled();
    expect(mockUpdateUser).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'No changes',
      'You have not changed any details.',
    );
  });

  test('Never Married sets children to 0 and sends only the changes', async () => {
    const screen = await render(EditPersonalScreen);
    // "Any" is for partner preferences, not a member's own status.
    expect(select(screen.root, 'Marital status').props.options).toEqual([
      'Never Married',
      'Divorced',
      'Widowed',
    ]);
    await act(async () =>
      select(screen.root, 'Marital status').props.onChange('Never Married'),
    );
    expect(screen.input('Number of children').props.editable).toBe(false);
    await act(async () => select(screen.root, 'Height').props.onChange('5.8'));
    await screen.press(
      screen.root.find(
        n => n.props.title === 'Save Changes' && n.props.onPress,
      ),
    );
    expect(updatePersonalProfile).toHaveBeenCalledWith({
      height: '5.8',
      marital_status: 'Never Married',
      no_of_child: 0,
    });
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Profile updated',
      'Personal details updated successfully.',
      expect.any(Array),
    );
  });

  test('a changed birth time is sent with the date; API errors go under fields', async () => {
    updatePersonalProfile.mockRejectedValueOnce({
      message: 'Invalid.',
      fieldErrors: { birth_date_time: ['Adults only.'] },
    });
    const screen = await render(EditPersonalScreen);
    await act(async () =>
      screen.root
        .find(n => n.props.placeholder === 'Hour' && n.props.options)
        .props.onChange('09'),
    );
    await screen.press(
      screen.root.find(
        n => n.props.title === 'Save Changes' && n.props.onPress,
      ),
    );
    expect(updatePersonalProfile).toHaveBeenCalledWith({
      birth_date_time: '2000-04-04 09:32 PM',
    });
    expect(screen.texts()).toContain('Adults only.');
    expect(screen.texts()).not.toContain('Invalid.');
  });

  test('a failed load offers Retry', async () => {
    getRegistrationOptions.mockRejectedValueOnce({ message: 'Offline' });
    const screen = await render(EditPersonalScreen);
    expect(screen.texts()).toContain('Offline');
    await screen.press(
      screen.root.find(
        n => n.props.title === 'Retry' && typeof n.props.onPress === 'function',
      ),
    );
    expect(screen.input('Place of birth').props.value).toBe('Shimla');
  });
});

describe('EditReligion', () => {
  const religion = {
    ...fresh,
    religion: 'Hindu',
    cast: 'Rajput',
    sub_cast: '',
    gotra: 'Kashyap',
    mother_tongue: 'Hindi',
    manglik: 'No',
  };
  const field = (root, label) =>
    root.find(
      n =>
        n.props.label === label &&
        typeof n.props.onChange === 'function' &&
        n.props.options,
    );
  const save = screen =>
    screen.press(
      screen.root.find(
        n => n.props.title === 'Save Changes' && n.props.onPress,
      ),
    );

  beforeEach(() => getCurrentMember.mockResolvedValue(religion));

  test("loads the details with the religion's castes", async () => {
    const screen = await render(EditReligionScreen);
    expect(field(screen.root, 'Religion').props.value).toBe('Hindu');
    expect(field(screen.root, 'Caste').props.options).toEqual(['Rajput']);
    expect(screen.input('Gotra').props.value).toBe('Kashyap');
    expect(field(screen.root, 'Manglik').props.value).toBe('No');
  });

  test('with nothing changed it says so', async () => {
    const screen = await render(EditReligionScreen);
    await save(screen);
    expect(updateReligionProfile).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'No changes',
      'You have not changed any details.',
    );
  });

  test('a new religion clears the caste; only changes are sent', async () => {
    const screen = await render(EditReligionScreen);
    await act(async () =>
      field(screen.root, 'Religion').props.onChange('Sikh'),
    );
    expect(field(screen.root, 'Caste').props.value).toBe('');
    expect(field(screen.root, 'Caste').props.options).toEqual(['Jat Sikh']);
    await act(async () =>
      field(screen.root, 'Caste').props.onChange('Jat Sikh'),
    );
    await save(screen);
    expect(updateReligionProfile).toHaveBeenCalledWith({
      religion: 'Sikh',
      cast: 'Jat Sikh',
    });
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Profile updated',
      'Religion and community details updated successfully.',
      expect.any(Array),
    );
  });

  test('API field errors go under the field', async () => {
    updateReligionProfile.mockRejectedValueOnce({
      message: 'Invalid.',
      fieldErrors: { gotra: ['The gotra is too long.'] },
    });
    const screen = await render(EditReligionScreen);
    await act(async () => screen.input('Gotra').props.onChangeText('X'));
    await save(screen);
    expect(screen.texts()).toContain('The gotra is too long.');
    expect(screen.texts()).not.toContain('Invalid.');
  });
});

describe('EditEducationCareer', () => {
  const career = {
    ...fresh,
    education: ' B.Tech ',
    employed_in: 'Private',
    occupation: 'Old Job',
    designation: 'Lead',
    about_my_career: '',
  };
  const field = (root, label) =>
    root.find(
      n =>
        n.props.label === label &&
        typeof n.props.onChange === 'function' &&
        n.props.options,
    );
  const save = screen =>
    screen.press(
      screen.root.find(
        n => n.props.title === 'Save Changes' && n.props.onPress,
      ),
    );

  beforeEach(() => getCurrentMember.mockResolvedValue(career));

  test('loads list values as stored, keeping ones not offered', async () => {
    const screen = await render(EditEducationCareerScreen);
    expect(field(screen.root, 'Highest Qualification').props.value).toBe(
      ' B.Tech ',
    );
    expect(field(screen.root, 'Occupation').props.options).toContain('Old Job');
    expect(screen.input('Designation').props.value).toBe('Lead');
    expect(screen.input('About my career').props.multiline).toBe(true);
  });

  test('with nothing changed it says so', async () => {
    const screen = await render(EditEducationCareerScreen);
    await save(screen);
    expect(updateEducationCareerProfile).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'No changes',
      'You have not changed any details.',
    );
  });

  test('sends only the changes', async () => {
    const screen = await render(EditEducationCareerScreen);
    await act(async () =>
      field(screen.root, 'Annual income').props.onChange('4-6 Lakh'),
    );
    await act(async () =>
      screen.input('About my career').props.onChangeText(' Teaching. '),
    );
    await save(screen);
    expect(updateEducationCareerProfile).toHaveBeenCalledWith({
      annual_income: '4-6 Lakh',
      about_my_career: 'Teaching.',
    });
    // The session takes the saved profile (header, Discover).
    expect(mockUpdateUser).toHaveBeenCalledWith(fresh);
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Profile updated',
      'Education and career details updated successfully.',
      expect.any(Array),
    );
  });

  test('API field errors go under the field', async () => {
    updateEducationCareerProfile.mockRejectedValueOnce({
      message: 'Invalid.',
      fieldErrors: { designation: ['The designation is too long.'] },
    });
    const screen = await render(EditEducationCareerScreen);
    await act(async () => screen.input('Designation').props.onChangeText('X'));
    await save(screen);
    expect(screen.texts()).toContain('The designation is too long.');
    expect(screen.texts()).not.toContain('Invalid.');
  });
});

describe('EditLocation', () => {
  const location = {
    ...fresh,
    country_living_in: 'India',
    state_living_in: 'Himachal Pradesh',
    city_living_in: 'Kangra',
    address_living_in: 'Ward 4',
    native_place: 'Palampur',
  };
  const select = (root, label) =>
    root.find(
      n =>
        n.props.label === label &&
        typeof n.props.onChange === 'function' &&
        n.props.options,
    );
  const save = screen =>
    screen.press(
      screen.root.find(
        n => n.props.title === 'Save Changes' && n.props.onPress,
      ),
    );

  beforeEach(() => getCurrentMember.mockResolvedValue(location));

  test("loads the stored places with their country's states and cities", async () => {
    const screen = await render(EditLocationScreen);
    expect(getStates).toHaveBeenCalledWith(101);
    expect(getCities).toHaveBeenCalledWith(13);
    expect(select(screen.root, 'Country').props.value).toBe('India');
    expect(select(screen.root, 'State').props.options).toEqual([
      'Himachal Pradesh',
      'Punjab',
    ]);
    expect(select(screen.root, 'City').props.value).toBe('Kangra');
    expect(screen.input('Native place').props.value).toBe('Palampur');
  });

  test('with nothing changed it says so', async () => {
    const screen = await render(EditLocationScreen);
    await save(screen);
    expect(updateLocationProfile).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'No changes',
      'You have not changed any details.',
    );
  });

  test('a new state clears the city, typed when the API has none', async () => {
    const screen = await render(EditLocationScreen);
    await act(async () =>
      select(screen.root, 'State').props.onChange('Punjab'),
    );
    expect(getCities).toHaveBeenLastCalledWith(28);
    expect(screen.input('City').props.value).toBe('');
    await act(async () =>
      screen.input('City').props.onChangeText(' Ludhiana '),
    );
    await save(screen);
    expect(updateLocationProfile).toHaveBeenCalledWith({
      state_living_in: 'Punjab',
      city_living_in: 'Ludhiana',
    });
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Profile updated',
      'Location details updated successfully.',
      expect.any(Array),
    );
  });

  test('a new country clears the state and city', async () => {
    const screen = await render(EditLocationScreen);
    await act(async () =>
      select(screen.root, 'Country').props.onChange('Canada'),
    );
    expect(getStates).toHaveBeenLastCalledWith(38);
    expect(select(screen.root, 'State').props.value).toBe('');
    expect(screen.root.findAll(n => n.props.label === 'City')).toHaveLength(0);
  });

  test('API field errors go under the field', async () => {
    updateLocationProfile.mockRejectedValueOnce({
      message: 'Invalid.',
      fieldErrors: { native_place: ['The native place is too long.'] },
    });
    const screen = await render(EditLocationScreen);
    await act(async () => screen.input('Native place').props.onChangeText('X'));
    await save(screen);
    expect(screen.texts()).toContain('The native place is too long.');
    expect(screen.texts()).not.toContain('Invalid.');
  });
});

describe('EditFamily', () => {
  const family = {
    ...fresh,
    family_type: 'Nuclear',
    family_status: 'Upper middle class',
    father_name: 'Ram',
    no_of_brothers: '2',
    married_brothers: '1',
    no_of_sisters: '5+',
    married_sisters: '',
  };
  const select = (root, label) =>
    root.find(
      n =>
        n.props.label === label &&
        typeof n.props.onChange === 'function' &&
        n.props.options,
    );
  const save = screen =>
    screen.press(
      screen.root.find(
        n => n.props.title === 'Save Changes' && n.props.onPress,
      ),
    );

  beforeEach(() => getCurrentMember.mockResolvedValue(family));

  test('loads the details, keeping stored values not offered', async () => {
    const screen = await render(EditFamilyScreen);
    expect(select(screen.root, 'Family type').props.value).toBe('Nuclear');
    expect(select(screen.root, 'Family status').props.options).toContain(
      'Upper middle class',
    );
    expect(select(screen.root, 'Number of sisters').props.value).toBe('5+');
    expect(select(screen.root, 'Married brothers').props.options).toEqual([
      '0',
      '1',
      '2',
    ]);
    expect(screen.input("Father's name").props.value).toBe('Ram');
  });

  test('with nothing changed it says so', async () => {
    const screen = await render(EditFamilyScreen);
    await save(screen);
    expect(updateFamilyProfile).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'No changes',
      'You have not changed any details.',
    );
  });

  test('no brothers locks married at 0; only changes are sent', async () => {
    const screen = await render(EditFamilyScreen);
    await act(async () =>
      select(screen.root, 'Number of brothers').props.onChange('0'),
    );
    const married = select(screen.root, 'Married brothers');
    expect(married.props.value).toBe('0');
    expect(married.props.disabled).toBe(true);
    await act(async () =>
      select(screen.root, 'Family status').props.onChange('Rich'),
    );
    await act(async () =>
      screen.input("Mother's name").props.onChangeText(' Sita '),
    );
    await save(screen);
    expect(updateFamilyProfile).toHaveBeenCalledWith({
      family_status: 'Rich',
      mother_name: 'Sita',
      no_of_brothers: 0,
      married_brothers: 0,
    });
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Profile updated',
      'Family details updated successfully.',
      expect.any(Array),
    );
  });

  test('API field errors go under the field', async () => {
    updateFamilyProfile.mockRejectedValueOnce({
      message: 'Invalid.',
      fieldErrors: { father_name: ['The father name is too long.'] },
    });
    const screen = await render(EditFamilyScreen);
    await act(async () =>
      screen.input("Father's name").props.onChangeText('X'),
    );
    await save(screen);
    expect(screen.texts()).toContain('The father name is too long.');
    expect(screen.texts()).not.toContain('Invalid.');
  });
});

describe('EditLifestyle', () => {
  const lifestyle = {
    ...fresh,
    about_me: 'I like hiking.',
    diet: 'Pure Veg',
    is_drinking: 'No',
    is_smoking: '',
  };
  const chips = (root, label) =>
    root.find(
      n =>
        n.props.label === label &&
        typeof n.props.onChange === 'function' &&
        n.props.options,
    );
  const save = screen =>
    screen.press(
      screen.root.find(
        n => n.props.title === 'Save Changes' && n.props.onPress,
      ),
    );

  beforeEach(() => getCurrentMember.mockResolvedValue(lifestyle));

  test('loads the details, keeping a stored diet not offered', async () => {
    const screen = await render(EditLifestyleScreen);
    expect(screen.input('About me').props.value).toBe('I like hiking.');
    expect(chips(screen.root, 'Diet').props.options).toEqual([
      'Veg',
      'Non Veg',
      'Veg & Non-Veg',
      'Pure Veg',
    ]);
    expect(chips(screen.root, 'Do you drink?').props.value).toBe('No');
  });

  test('with nothing changed it says so', async () => {
    const screen = await render(EditLifestyleScreen);
    await save(screen);
    expect(updateLifestyleProfile).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'No changes',
      'You have not changed any details.',
    );
  });

  test('sends only the changes', async () => {
    const screen = await render(EditLifestyleScreen);
    await act(async () => chips(screen.root, 'Diet').props.onChange('Veg'));
    await act(async () =>
      chips(screen.root, 'Do you smoke?').props.onChange('No'),
    );
    await act(async () =>
      screen.input('About me').props.onChangeText(' I like music. '),
    );
    await save(screen);
    expect(updateLifestyleProfile).toHaveBeenCalledWith({
      about_me: 'I like music.',
      diet: 'Veg',
      is_smoking: 'No',
    });
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Profile updated',
      'Lifestyle details updated successfully.',
      expect.any(Array),
    );
  });

  test('opened from the hub it reuses the fresh profile; a save stores the result', async () => {
    const client = newClient();
    await render(EditProfileScreen, client);
    act(() => mounted.unmount());

    const screen = await render(EditLifestyleScreen, client);
    // The hub's read, under 30 s old: no second read.
    expect(getCurrentMember).toHaveBeenCalledTimes(1);
    expect(screen.input('About me').props.value).toBe('I like hiking.');

    await act(async () => chips(screen.root, 'Diet').props.onChange('Veg'));
    await save(screen);
    // In the session and in the shared profile the other screens show.
    expect(mockUpdateUser).toHaveBeenCalledWith(fresh);
    expect(client.getQueryData(queryKeys.currentMember(1))).toEqual(fresh);
  });

  test('API field errors go under the field', async () => {
    updateLifestyleProfile.mockRejectedValueOnce({
      message: 'Invalid.',
      fieldErrors: { about_me: ['The about me is too long.'] },
    });
    const screen = await render(EditLifestyleScreen);
    await act(async () => screen.input('About me').props.onChangeText('X'));
    await save(screen);
    expect(screen.texts()).toContain('The about me is too long.');
    expect(screen.texts()).not.toContain('Invalid.');
  });
});

describe('EditPartnerPreferences', () => {
  const partner = {
    ...fresh,
    looking_for: 'Never Married',
    partner_religion: 'Hindu',
    partner_cast: 'Rajput,Old Caste',
    partner_age_from: '25',
    partner_age_to: '30',
    partner_height_from: '5.7',
    partner_height_to: '0',
    partner_occupation: 'Private',
    is_partner_manglik: 'No',
    partner_country: 'India',
    partner_state: 'Himachal Pradesh',
  };
  const field = (root, label) =>
    root.find(
      n =>
        n.props.label === label &&
        typeof n.props.onChange === 'function' &&
        n.props.options,
    );
  const ranged = (root, placeholder) =>
    root.findAll(
      n =>
        n.props.placeholder === placeholder &&
        typeof n.props.onChange === 'function' &&
        n.props.options,
    );
  const save = screen =>
    screen.press(
      screen.root.find(
        n => n.props.title === 'Save Changes' && n.props.onPress,
      ),
    );

  beforeEach(() => getCurrentMember.mockResolvedValue(partner));

  test('loads the preferences as picks, keeping values not offered', async () => {
    const screen = await render(EditPartnerPreferencesScreen);
    expect(field(screen.root, 'Looking for').props.value).toEqual([
      'Never Married',
    ]);
    const caste = field(screen.root, 'Caste');
    expect(caste.props.value).toEqual(['Rajput', 'Old Caste']);
    expect(caste.props.options).toEqual(['Any', 'Rajput', 'Old Caste']);
    expect(field(screen.root, 'Occupation').props.options).toEqual([
      'Any',
      'Private',
      'Government',
    ]);
    const [ageFrom, heightFrom] = ranged(screen.root, 'From');
    expect(ageFrom.props.value).toBe('25');
    expect(heightFrom.props.value).toBe('5.7');
    expect(getStates).toHaveBeenCalledWith(101);
    expect(field(screen.root, 'State').props.value).toBe('Himachal Pradesh');
  });

  test('with nothing changed it says so', async () => {
    const screen = await render(EditPartnerPreferencesScreen);
    await save(screen);
    expect(updatePartnerPreferencesProfile).not.toHaveBeenCalled();
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'No changes',
      'You have not changed any details.',
    );
  });

  test('a reversed range is caught before saving', async () => {
    const screen = await render(EditPartnerPreferencesScreen);
    await act(async () => ranged(screen.root, 'To')[0].props.onChange('20'));
    await save(screen);
    expect(updatePartnerPreferencesProfile).not.toHaveBeenCalled();
    expect(screen.texts()).toContain('Must not be below the minimum age.');
  });

  test('sends only the changes', async () => {
    const screen = await render(EditPartnerPreferencesScreen);
    await act(async () =>
      field(screen.root, 'Religion').props.onChange(['Hindu', 'Sikh']),
    );
    await act(async () => field(screen.root, 'Manglik').props.onChange('Any'));
    await act(async () => ranged(screen.root, 'To')[0].props.onChange('35'));
    await save(screen);
    expect(updatePartnerPreferencesProfile).toHaveBeenCalledWith({
      partner_religion: 'Hindu,Sikh',
      is_partner_manglik: 'Any',
      partner_age_from: 25,
      partner_age_to: 35,
    });
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Profile updated',
      'Partner preferences updated successfully.',
      expect.any(Array),
    );
  });

  test('API field errors go under the field', async () => {
    updatePartnerPreferencesProfile.mockRejectedValueOnce({
      message: 'Invalid.',
      fieldErrors: {
        partner_height_to: ['The partner height to must be greater.'],
      },
    });
    const screen = await render(EditPartnerPreferencesScreen);
    await act(async () => ranged(screen.root, 'To')[1].props.onChange('5.8'));
    await save(screen);
    expect(screen.texts()).toContain('The partner height to must be greater.');
    expect(screen.texts()).not.toContain('Invalid.');
  });
});
