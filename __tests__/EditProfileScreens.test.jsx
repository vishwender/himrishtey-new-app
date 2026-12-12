import React from 'react';
import { Alert } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { getCurrentMember } from '../src/api/authApi';
import { getRegistrationOptions } from '../src/api/optionsApi';
import {
  updateBasicProfile,
  updatePersonalProfile,
  updateReligionProfile,
  updateEducationCareerProfile,
} from '../src/api/profileApi';
import EditBasicScreen from '../src/screens/profile/edit/EditBasicScreen';
import EditPersonalScreen from '../src/screens/profile/edit/EditPersonalScreen';
import EditProfileScreen from '../src/screens/profile/edit/EditProfileScreen';
import EditReligionScreen from '../src/screens/profile/edit/EditReligionScreen';
import EditEducationCareerScreen from '../src/screens/profile/edit/EditEducationCareerScreen';

jest.mock('../src/api/authApi', () => ({ getCurrentMember: jest.fn() }));
jest.mock('../src/api/profileApi', () => ({
  updateBasicProfile: jest.fn(),
  updatePersonalProfile: jest.fn(),
  updateReligionProfile: jest.fn(),
  updateEducationCareerProfile: jest.fn(),
}));
jest.mock('../src/api/optionsApi', () => ({
  getRegistrationOptions: jest.fn(),
}));

const mockUser = { id: 1, profile_id: 'HR1', profile_completed: 40 };
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser }),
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
  getCurrentMember.mockResolvedValue(fresh);
  getRegistrationOptions.mockResolvedValue({
    heights: [
      { value: '5.7', label: '5 ft 7 in' },
      { value: '5.8', label: '5 ft 8 in' },
    ],
    marital_statuses: ['Never Married', 'Divorced', 'Widowed'],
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

async function render(Component) {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider>
        <Component />
      </SafeAreaProvider>,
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
  test('shows completion and opens built forms; the rest are Coming soon', async () => {
    const screen = await render(EditProfileScreen);
    expect(screen.texts()).toContain('78%');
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
    expect(new Set(soon.map(n => n.props.accessibilityLabel)).size).toBe(4);
  });
});

describe('EditBasic', () => {
  test('loads the details, saves only what is needed and goes back', async () => {
    const screen = await render(EditBasicScreen);
    expect(screen.texts()).toContain('HR1');
    expect(screen.input('Full Name').props.value).toBe('Asha');

    await act(async () =>
      screen.input('Full Name').props.onChangeText('Asha Devi'),
    );
    await screen.press(
      screen.root.find(
        n => n.props.title === 'Save Changes' && n.props.onPress,
      ),
    );

    expect(updateBasicProfile).toHaveBeenCalledWith({
      full_name: 'Asha Devi',
      alternate_number: null,
      whatsapp_number: null,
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
    await act(async () => screen.input('Full Name').props.onChangeText(' '));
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
        n =>
          n.props.accessibilityLabel === 'Retry loading your profile' &&
          typeof n.props.onPress === 'function',
      ),
    );
    expect(screen.input('Full Name').props.value).toBe('Asha');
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
    expect(screen.input('Place of Birth').props.value).toBe('Shimla');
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
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'No changes',
      'You have not changed any details.',
    );
  });

  test('Never Married sets children to 0 and sends only the changes', async () => {
    const screen = await render(EditPersonalScreen);
    await act(async () =>
      select(screen.root, 'Marital Status').props.onChange('Never Married'),
    );
    expect(screen.input('Number of Children').props.editable).toBe(false);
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
        n =>
          n.props.accessibilityLabel === 'Retry loading your details' &&
          typeof n.props.onPress === 'function',
      ),
    );
    expect(screen.input('Place of Birth').props.value).toBe('Shimla');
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
    expect(screen.input('About My Career').props.multiline).toBe(true);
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
      field(screen.root, 'Annual Income').props.onChange('4-6 Lakh'),
    );
    await act(async () =>
      screen.input('About My Career').props.onChangeText(' Teaching. '),
    );
    await save(screen);
    expect(updateEducationCareerProfile).toHaveBeenCalledWith({
      annual_income: '4-6 Lakh',
      about_my_career: 'Teaching.',
    });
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
