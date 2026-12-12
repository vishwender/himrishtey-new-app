import React from 'react';
import { Alert, FlatList } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { addShortlist, sendInterest } from '../src/api/discoverApi';
import { getMemberProfile } from '../src/api/memberApi';
import {
  getCities,
  getRegistrationOptions,
  getStates,
} from '../src/api/optionsApi';
import { advancedSearch, quickSearch } from '../src/api/searchApi';
import AppSelect from '../src/components/AppSelect';
import { subscribeMemberActed } from '../src/services/memberEvents';
import SearchScreen from '../src/screens/search/SearchScreen';

jest.mock('../src/api/searchApi', () => ({
  quickSearch: jest.fn(),
  advancedSearch: jest.fn(),
}));
jest.mock('../src/api/memberApi', () => ({ getMemberProfile: jest.fn() }));
jest.mock('../src/api/discoverApi', () => ({
  sendInterest: jest.fn(),
  addShortlist: jest.fn(),
}));
jest.mock('../src/api/optionsApi', () => ({
  getRegistrationOptions: jest.fn(),
  getStates: jest.fn(),
  getCities: jest.fn(),
}));
// The tab header (AppHeader) reads the signed-in member.
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { full_name: 'Me', profile_id: 'HR1' },
    signOut: jest.fn(),
  }),
}));

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

const { act } = ReactTestRenderer;

const OPTIONS = {
  heights: [
    { value: '5.2', label: '5\' 2"' },
    { value: '5.8', label: '5\' 8"' },
  ],
  religions: ['Hindu', 'Sikh'],
  castes: [
    { name: 'Rajput', religion: 'Hindu' },
    { name: 'Jat', religion: 'Sikh' },
  ],
  marital_statuses: ['Never Married', 'Divorced'],
  mother_tongues: ['Hindi', 'Pahari'],
  manglik: ['Yes', 'No'],
  countries: [{ id: 101, name: 'India' }],
  educations: [' B.Tech'],
  occupations: ['Engineer'],
  employed_in: ['Private'],
  annual_incomes: ['5-10 Lakh'],
};

const member = id => ({
  id,
  profile_id: `HR${id}`,
  full_name: `Member ${id}`,
  age: 27,
});
const page = (members, current = 1, last = 1, total = members.length) => ({
  members,
  page: current,
  lastPage: last,
  total,
});

let mounted;
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  getRegistrationOptions.mockResolvedValue(OPTIONS);
  getStates.mockResolvedValue([{ id: 9, name: 'Himachal Pradesh' }]);
  getCities.mockResolvedValue([]);
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
});

async function renderScreen() {
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <SafeAreaProvider>
        <SearchScreen />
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
  const press = async (role, label) => {
    const node = root.find(
      n =>
        n.props.accessibilityRole === role &&
        typeof n.props.onPress === 'function' &&
        (n.props.accessibilityLabel === label ||
          n.findAll(t => t.type === 'Text' && t.props.children === label)
            .length > 0),
    );
    await act(async () => node.props.onPress());
  };
  const select = (labelOrPlaceholder, index = 0) =>
    root.findAll(
      n =>
        n.type === AppSelect &&
        (n.props.label === labelOrPlaceholder ||
          n.props.placeholder === labelOrPlaceholder),
    )[index];
  const choose = async (label, value, index) => {
    await act(async () => select(label, index).props.onChange(value));
  };
  return { root, texts, press, select, choose };
}

test('Quick search needs a filter, then sends only the chosen ones', async () => {
  quickSearch.mockResolvedValue(page([member(1), member(2)], 1, 1, 2));
  const screen = await renderScreen();

  await screen.press('button', 'Search profiles');
  expect(quickSearch).not.toHaveBeenCalled();
  expect(screen.texts()).toContain('Choose at least one filter.');

  await screen.choose('Religion', 'Sikh');
  // Caste narrows to the religion.
  expect(screen.select('Caste').props.options).toEqual([
    { value: '', label: 'Any' },
    'Jat',
  ]);
  await screen.choose('From', '25');
  await screen.press('button', 'Search profiles');
  expect(quickSearch).toHaveBeenCalledWith(
    { age_from: '25', religion: 'Sikh' },
    1,
  );
  const text = screen.texts();
  expect(text).toContain('2 matches');
  expect(text).toContain('Member 2, 27');
});

test('a reversed age range shows the error under the field', async () => {
  const screen = await renderScreen();

  await screen.choose('From', '40');
  await screen.choose('To', '30');
  await screen.press('button', 'Search profiles');
  expect(quickSearch).not.toHaveBeenCalled();
  expect(screen.select('To').props.error).toBe(
    'Must be at least the minimum age.',
  );
});

test('Advanced search sends location names and loads states for the country', async () => {
  advancedSearch.mockResolvedValue(page([]));
  const screen = await renderScreen();

  await screen.press('tab', 'Advanced');
  await screen.choose('Country', 'India');
  expect(getStates).toHaveBeenCalledWith(101);
  await screen.choose('State', 'Himachal Pradesh');
  await screen.choose('Education', ' B.Tech');
  await screen.choose('From', '5.2', 1);
  await screen.press('button', 'Search profiles');
  expect(advancedSearch).toHaveBeenCalledWith(
    {
      height_from: '5.2',
      country_living_in: 'India',
      state_living_in: 'Himachal Pradesh',
      education: ' B.Tech',
    },
    1,
  );
  expect(screen.texts()).toContain('No matching profiles');
});

test('loads the next page at the end of the results', async () => {
  quickSearch
    .mockResolvedValueOnce(page([member(1)], 1, 2, 2))
    .mockResolvedValueOnce(page([member(2)], 2, 2, 2));
  const screen = await renderScreen();

  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search profiles');
  await act(async () => screen.root.findByType(FlatList).props.onEndReached());
  expect(quickSearch).toHaveBeenLastCalledWith({ religion: 'Hindu' }, 2);
  expect(screen.texts()).toContain('Member 2, 27');

  // No more pages.
  await act(async () => screen.root.findByType(FlatList).props.onEndReached());
  expect(quickSearch).toHaveBeenCalledTimes(2);
});

test('shows the server message when a search fails', async () => {
  quickSearch.mockRejectedValue({
    message: 'Unable to reach the server.',
    fieldErrors: {},
  });
  const screen = await renderScreen();

  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search profiles');
  expect(screen.texts()).toContain('Unable to reach the server.');
});

test('result actions confirm and tell the Discover feed', async () => {
  quickSearch.mockResolvedValue(page([member(1)]));
  sendInterest.mockResolvedValue({ sent: true, id: 3, status: '0' });
  addShortlist.mockResolvedValue({ shortlisted: true });
  const events = [];
  const unsubscribe = subscribeMemberActed(e => events.push(e));
  const screen = await renderScreen();

  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search profiles');
  await screen.press('button', 'Send Interest');
  expect(sendInterest).toHaveBeenCalledWith(1);
  expect(Alert.alert).toHaveBeenCalledWith(
    'Interest sent',
    'Your interest has been sent.',
  );
  await screen.press('button', 'Shortlist');
  expect(addShortlist).toHaveBeenCalledWith(1);
  expect(events).toEqual([
    { memberId: '1', acted: true },
    { memberId: '1', acted: true },
  ]);
  // The card stays in the results.
  expect(screen.texts()).toContain('Member 1, 27');

  await screen.press('button', 'View profile of Member 1');
  expect(mockNavigate).toHaveBeenCalledWith('MemberProfile', {
    profileId: 'HR1',
  });
  unsubscribe();
});

test('Profile ID checks the profile exists, then opens it', async () => {
  getMemberProfile
    .mockRejectedValueOnce({ message: 'Profile not found.' })
    .mockResolvedValueOnce(member(5));
  const screen = await renderScreen();

  await screen.press('tab', 'Profile ID');
  const input = () =>
    screen.root.find(
      n =>
        n.type === 'TextInput' && n.props.accessibilityLabel === 'Profile ID',
    );
  await screen.press('button', 'Find profile');
  expect(screen.texts()).toContain('Enter a profile ID.');

  await act(async () => input().props.onChangeText(' HR5 '));
  await screen.press('button', 'Find profile');
  expect(screen.texts()).toContain('Profile not found.');
  expect(mockNavigate).not.toHaveBeenCalled();

  await screen.press('button', 'Find profile');
  expect(getMemberProfile).toHaveBeenLastCalledWith('HR5');
  expect(mockNavigate).toHaveBeenCalledWith('MemberProfile', {
    profileId: 'HR5',
  });
});

test('shows Try again when the filter lists fail to load', async () => {
  getRegistrationOptions
    .mockRejectedValueOnce({ message: 'Unable to reach the server.' })
    .mockResolvedValueOnce(OPTIONS);
  const screen = await renderScreen();

  expect(screen.texts()).toContain('Unable to reach the server.');
  await screen.press('button', 'Try again');
  expect(screen.select('Religion')).toBeTruthy();
});
