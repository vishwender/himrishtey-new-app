import React from 'react';
import {
  AccessibilityInfo,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  ToastAndroid,
} from 'react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import ReactTestRenderer from 'react-test-renderer';
import TopiLoader from '../src/components/TopiLoader';
import { profileList } from '../src/services/profileQueue';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { addShortlist, sendInterest } from '../src/api/discoverApi';
import {
  cancelInterest,
  getMemberProfile,
  removeShortlist,
} from '../src/api/memberApi';
import {
  getCities,
  getRegistrationOptions,
  getStates,
} from '../src/api/optionsApi';
import { advancedSearch, quickSearch } from '../src/api/searchApi';
import AppSelect from '../src/components/AppSelect';
import AppTextInput from '../src/components/AppTextInput';
import { queryKeys } from '../src/query/keys';
import SearchScreen from '../src/screens/search/SearchScreen';
import createTestQueryClient from '../jest/queryClient';

jest.mock('../src/api/searchApi', () => ({
  quickSearch: jest.fn(),
  advancedSearch: jest.fn(),
}));
jest.mock('../src/api/memberApi', () => ({
  getMemberProfile: jest.fn(),
  cancelInterest: jest.fn(),
  removeShortlist: jest.fn(),
}));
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
    user: { id: 1, full_name: 'Me', profile_id: 'HR1' },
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

// The last render's cache, and a relation stored in it.
let lastClient;
const relation = (otherId, kind) =>
  lastClient.getQueryData(queryKeys.memberRelation(1, otherId, kind));

async function renderScreen(client = createTestQueryClient()) {
  lastClient = client;
  let renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <QueryClientProvider client={client}>
        <SafeAreaProvider>
          <SearchScreen />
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

  await screen.press('button', 'Search Profiles');
  expect(quickSearch).not.toHaveBeenCalled();
  expect(screen.texts()).toContain('Choose at least one filter.');

  await screen.choose('Religion', 'Sikh');
  // Caste narrows to the religion.
  expect(screen.select('Caste').props.options).toEqual([
    { value: '', label: 'Any' },
    'Jat',
  ]);
  await screen.choose('Age from', '25');
  await screen.press('button', 'Search Profiles');
  expect(quickSearch).toHaveBeenCalledWith(
    { age_from: '25', religion: 'Sikh' },
    1,
  );
  const text = screen.texts();
  expect(text).toContain('2 matches');
  expect(text).toContain('Member 2, 27');
});

test('an empty range says From and To; a chosen value shows alone', async () => {
  const screen = await renderScreen();
  expect(screen.texts()).toContain('From: Any');
  expect(screen.texts()).toContain('To: Any');

  await screen.choose('Age from', '25');
  expect(screen.texts()).not.toContain('From: Any');
  expect(screen.texts()).toContain('25');
  expect(screen.texts()).toContain('To: Any');
});

test('a message above the Search button scrolls the whole button into view', async () => {
  const scrollTo = jest
    .spyOn(FlatList.prototype, 'scrollToOffset')
    .mockImplementation(() => {});
  const screen = await renderScreen();
  const list = () => screen.root.findByType(FlatList);
  const layoutButton = y =>
    act(async () =>
      screen.root
        .findAll(n => n.props.testID === 'search-button')[0]
        .props.onLayout({ nativeEvent: { layout: { y, height: 44 } } }),
    );
  await act(async () =>
    list().props.onLayout({ nativeEvent: { layout: { height: 500 } } }),
  );

  // No message: laying the button out does not scroll.
  await layoutButton(480);
  expect(scrollTo).not.toHaveBeenCalled();

  await screen.press('button', 'Search Profiles');
  await layoutButton(514);
  const room = list().props.contentContainerStyle[1].paddingTop;
  const offset = room + 514 + 44 + 12 - 500;
  expect(scrollTo).toHaveBeenCalledTimes(1);
  expect(scrollTo).toHaveBeenCalledWith({ offset, animated: true });

  // Already scrolled that far: it stays.
  await act(async () =>
    list().props.onScroll({ nativeEvent: { contentOffset: { y: offset } } }),
  );
  await layoutButton(514);
  expect(scrollTo).toHaveBeenCalledTimes(1);
  scrollTo.mockRestore();
});

test('a reversed age range shows the error under the field', async () => {
  const screen = await renderScreen();

  await screen.choose('Age from', '40');
  await screen.choose('Age to', '30');
  await screen.press('button', 'Search Profiles');
  expect(quickSearch).not.toHaveBeenCalled();
  expect(screen.select('Age to').props.error).toBe(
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
  await screen.choose('Height from', '5.2');
  await screen.press('button', 'Search Profiles');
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

test('filters are grouped in titled sections: one in Quick, six in Advanced, one in Profile ID', async () => {
  const screen = await renderScreen();
  const headers = () =>
    screen.root
      .findAll(n => n.type === 'Text' && n.props.accessibilityRole === 'header')
      .map(n => n.props.children)
      .filter(title => title !== 'Search'); // the page title

  expect(headers()).toEqual(['Basic Details']);
  await screen.press('tab', 'Advanced');
  expect(headers()).toEqual([
    'Basic Details',
    'Community',
    'Location',
    'Education & Career',
    'Family',
    'Lifestyle',
  ]);
  await screen.press('tab', 'Profile ID');
  expect(headers()).toEqual(['Search by Profile ID']);
});

test('State and City show greyed out until their parent is picked', async () => {
  getCities.mockResolvedValue([{ id: 5, name: 'Palampur' }]);
  const screen = await renderScreen();

  await screen.press('tab', 'Advanced');
  expect(screen.select('State').props).toMatchObject({
    disabled: true,
    placeholder: 'Choose a country first',
    options: [],
  });
  expect(screen.select('City').props).toMatchObject({
    disabled: true,
    placeholder: 'Choose a state first',
  });

  await screen.choose('Country', 'India');
  expect(screen.select('State').props.disabled).toBe(false);
  expect(screen.select('City').props.disabled).toBe(true);

  await screen.choose('State', 'Himachal Pradesh');
  expect(getCities).toHaveBeenCalledWith(9);
  expect(screen.select('City').props).toMatchObject({
    disabled: false,
    options: [{ value: '', label: 'Any' }, 'Palampur'],
  });
});

test('a state with no city list says so', async () => {
  const screen = await renderScreen();

  await screen.press('tab', 'Advanced');
  await screen.choose('Country', 'India');
  await screen.choose('State', 'Himachal Pradesh');
  expect(screen.select('City').props).toMatchObject({
    disabled: true,
    placeholder: 'No cities listed',
  });
});

test('a new search scrolls to its results, loading more does not', async () => {
  const scroll = jest
    .spyOn(FlatList.prototype, 'scrollToOffset')
    .mockImplementation(() => {});
  quickSearch
    .mockResolvedValueOnce(page([member(1)], 1, 2, 2))
    .mockResolvedValueOnce(page([member(2)], 2, 2, 2));
  const screen = await renderScreen();
  const layoutHeading = y =>
    act(async () =>
      screen.root
        // The heading row: its own children include the title.
        .find(
          n =>
            typeof n.props.onLayout === 'function' &&
            []
              .concat(n.props.children)
              .some(child => child?.props?.children === 'Search Results'),
        )
        .props.onLayout({ nativeEvent: { layout: { y } } }),
    );

  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search Profiles');
  await layoutHeading(900);
  expect(scroll).toHaveBeenCalledTimes(1);
  // A little space (spacing.md) above the heading, below the room left for
  // the mode switches (94 dp).
  expect(scroll).toHaveBeenCalledWith({ offset: 982, animated: true });

  // Later layouts (more pages, a resize) leave the scroll alone.
  await act(async () => screen.root.findByType(FlatList).props.onEndReached());
  await layoutHeading(900);
  expect(scroll).toHaveBeenCalledTimes(1);
  scroll.mockRestore();
});

test('a new search scrolls to the topi while it loads', async () => {
  const scroll = jest
    .spyOn(FlatList.prototype, 'scrollToOffset')
    .mockImplementation(() => {});
  let answer;
  quickSearch.mockReturnValueOnce(
    new Promise(resolve => {
      answer = resolve;
    }),
  );
  const screen = await renderScreen();
  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search Profiles');
  await act(async () =>
    screen.root
      .findByType(TopiLoader)
      .props.onLayout({ nativeEvent: { layout: { y: 800 } } }),
  );
  expect(scroll).toHaveBeenCalledWith({ offset: 788, animated: true });

  await act(async () => answer(page([member(1)], 1, 1, 1)));
  expect(screen.root.findAllByType(TopiLoader)).toHaveLength(0);
  scroll.mockRestore();
});

test('Advanced search sends job location, the income range and family filters', async () => {
  getRegistrationOptions.mockResolvedValue({
    ...OPTIONS,
    annual_incomes: ['1 Lakh', '2 Lakh', '10 Lakh'],
  });
  advancedSearch.mockResolvedValue(page([]));
  const screen = await renderScreen();

  await screen.press('tab', 'Advanced');
  const jobLocation = screen.root.find(
    n => n.type === AppTextInput && n.props.label === 'Job location',
  );
  await act(async () => jobLocation.props.onChangeText(' Chandigarh '));
  await screen.choose('Employed in', 'Private');
  await screen.choose('Annual income from', '10 Lakh');
  await screen.choose('Annual income to', '2 Lakh');
  await screen.choose('Family type', 'Joint');
  await screen.choose('Family status', 'Upper Middle Class');
  expect(screen.select('Family type').props.options).toEqual([
    { value: '', label: 'Any' },
    'Nuclear',
    'Joint',
  ]);

  // 10 Lakh is above 2 Lakh in the list.
  await screen.press('button', 'Search Profiles');
  expect(advancedSearch).not.toHaveBeenCalled();
  expect(screen.select('Annual income to').props.error).toBe(
    'Must be at least the minimum income.',
  );

  await screen.choose('Annual income from', '1 Lakh');
  await screen.press('button', 'Search Profiles');
  expect(advancedSearch).toHaveBeenCalledWith(
    {
      job_location: 'Chandigarh',
      employed_in: 'Private',
      annual_income_from: '1 Lakh',
      annual_income_to: '2 Lakh',
      family_type: 'Joint',
      family_status: 'Upper Middle Class',
    },
    1,
  );
});

test('loads the next page at the end of the results', async () => {
  quickSearch
    .mockResolvedValueOnce(page([member(1)], 1, 2, 2))
    .mockResolvedValueOnce(page([member(2)], 2, 2, 2));
  const screen = await renderScreen();

  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search Profiles');
  await act(async () => screen.root.findByType(FlatList).props.onEndReached());
  expect(quickSearch).toHaveBeenLastCalledWith({ religion: 'Hindu' }, 2);
  expect(screen.texts()).toContain('Member 2, 27');

  // No more pages.
  await act(async () => screen.root.findByType(FlatList).props.onEndReached());
  expect(quickSearch).toHaveBeenCalledTimes(2);
});

test('each press of Search fetches afresh', async () => {
  quickSearch
    .mockResolvedValueOnce(page([member(1)]))
    .mockResolvedValueOnce(page([member(2)]));
  const screen = await renderScreen();

  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search Profiles');
  expect(screen.texts()).toContain('Member 1, 27');
  await screen.press('button', 'Search Profiles');
  expect(quickSearch).toHaveBeenCalledTimes(2);
  expect(screen.texts()).toContain('Member 2, 27');
  expect(screen.texts()).not.toContain('Member 1, 27');
});

test('pull to refresh starts the results again from the first page', async () => {
  quickSearch
    .mockResolvedValueOnce(page([member(1)], 1, 2, 2))
    .mockResolvedValueOnce(page([member(2)], 2, 2, 2))
    .mockResolvedValueOnce(page([member(3)], 1, 2, 2));
  const screen = await renderScreen();

  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search Profiles');
  await act(async () => screen.root.findByType(FlatList).props.onEndReached());
  expect(screen.texts()).toContain('Member 2, 27');

  await act(async () =>
    screen.root.findByType(RefreshControl).props.onRefresh(),
  );
  expect(quickSearch).toHaveBeenCalledTimes(3);
  expect(quickSearch).toHaveBeenLastCalledWith({ religion: 'Hindu' }, 1);
  expect(screen.texts()).toContain('Member 3, 27');
  expect(screen.texts()).not.toContain('Member 2, 27');
});

test('the filter lists load once and stay cached', async () => {
  const client = createTestQueryClient();
  await renderScreen(client);
  act(() => mounted.unmount());
  mounted = null;
  await renderScreen(client);
  expect(getRegistrationOptions).toHaveBeenCalledTimes(1);
});

test('shows the server message when a search fails', async () => {
  quickSearch.mockRejectedValue({
    message: 'Unable to reach the server.',
    fieldErrors: {},
  });
  const screen = await renderScreen();

  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search Profiles');
  expect(screen.texts()).toContain('Unable to reach the server.');
});

test('result buttons toggle and tell the Discover feed', async () => {
  quickSearch.mockResolvedValue(page([member(1)]));
  sendInterest.mockResolvedValue({ sent: true, id: 3, status: '0' });
  addShortlist.mockResolvedValue({ shortlisted: true });
  cancelInterest.mockResolvedValue(true);
  removeShortlist.mockResolvedValue(false);
  const screen = await renderScreen();

  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search Profiles');
  await screen.press('button', 'Send Interest');
  expect(sendInterest).toHaveBeenCalledWith(1);
  expect(Alert.alert).not.toHaveBeenCalled();
  expect(screen.texts()).toContain('Cancel Interest');

  const toast = jest.spyOn(ToastAndroid, 'show').mockImplementation(() => {});
  await screen.press('button', 'Shortlist');
  expect(addShortlist).toHaveBeenCalledWith(1);
  expect(screen.texts()).toContain('Shortlisted');
  expect(toast).toHaveBeenCalledWith(
    'Profile added to your Shortlisted profiles in Activities.',
    ToastAndroid.LONG,
  );
  toast.mockRestore();

  // Cancelling asks first, then uses the id the send returned.
  await screen.press('button', 'Cancel Interest');
  expect(Alert.alert.mock.calls[0][0]).toBe('Cancel interest?');
  expect(cancelInterest).not.toHaveBeenCalled();
  const options = Alert.alert.mock.calls[0][2];
  await act(async () =>
    options.find(b => b.text === 'Cancel Interest').onPress(),
  );
  expect(cancelInterest).toHaveBeenCalledWith(3);
  expect(screen.texts()).toContain('Send Interest');

  // Removing from the shortlist does not ask.
  await screen.press('button', 'Shortlisted');
  expect(removeShortlist).toHaveBeenCalledWith(1);
  expect(screen.texts()).not.toContain('Shortlisted');

  // Stored where every screen reads it (Discover, the profile).
  expect(relation(1, 'interest')).toEqual({ sent: false, interest: null });
  expect(relation(1, 'shortlist')).toBe(false);
  // The card stays in the results.
  expect(screen.texts()).toContain('Member 1, 27');

  await screen.press('button', 'View profile of Member 1');
  expect(mockNavigate).toHaveBeenCalledWith('MemberProfile', {
    profileId: 'HR1',
    listKey: 'search',
  });
  // The results are the Next button's list.
  expect(profileList('search').ids()).toEqual(['HR1']);
  expect(profileList('search').hasMore()).toBe(false);
});

test('a result shows what this session did on other screens', async () => {
  quickSearch.mockResolvedValue(page([member(1), member(2)]));
  const client = createTestQueryClient();
  // An interest sent and a shortlist made earlier, e.g. on Discover.
  client.setQueryData(queryKeys.memberRelation(1, 1, 'interest'), {
    sent: true,
    interest: { id: 4, status: '0' },
  });
  client.setQueryData(queryKeys.memberRelation(1, 2, 'shortlist'), true);
  const screen = await renderScreen(client);

  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search Profiles');
  const text = screen.texts();
  expect(text).toContain('Cancel Interest');
  expect(text).toContain('Shortlisted');
});

test('a failed result action shows the message and keeps the button', async () => {
  quickSearch.mockResolvedValue(page([member(1)]));
  sendInterest.mockRejectedValue({ message: 'Only active members can.' });
  const screen = await renderScreen();

  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search Profiles');
  await screen.press('button', 'Send Interest');
  expect(Alert.alert).toHaveBeenCalledWith(
    'Unable to send interest',
    'Only active members can.',
  );
  expect(screen.texts()).toContain('Send Interest');
});

test('your own Profile ID opens My Profile, without a lookup', async () => {
  const screen = await renderScreen();

  await screen.press('tab', 'Profile ID');
  await act(async () =>
    screen.root
      .find(
        n =>
          n.type === 'TextInput' && n.props.accessibilityLabel === 'Profile ID',
      )
      .props.onChangeText(' hr1 '),
  );
  await screen.press('button', 'Find Profile');
  expect(getMemberProfile).not.toHaveBeenCalled();
  expect(mockNavigate).toHaveBeenCalledWith('MyProfile');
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
  await screen.press('button', 'Find Profile');
  expect(screen.texts()).toContain('Enter a profile ID.');

  await act(async () => input().props.onChangeText(' HR5 '));
  await screen.press('button', 'Find Profile');
  expect(screen.texts()).toContain('Profile not found.');
  expect(mockNavigate).not.toHaveBeenCalled();

  await screen.press('button', 'Find Profile');
  expect(getMemberProfile).toHaveBeenLastCalledWith('HR5');
  expect(mockNavigate).toHaveBeenCalledWith('MemberProfile', {
    profileId: 'HR5',
  });
});

test('shows Retry when the filter lists fail to load', async () => {
  getRegistrationOptions
    .mockRejectedValueOnce({ message: 'Unable to reach the server.' })
    .mockResolvedValueOnce(OPTIONS);
  const screen = await renderScreen();

  expect(screen.texts()).toContain('Unable to reach the server.');
  await screen.press('button', 'Retry');
  expect(screen.select('Religion')).toBeTruthy();
});

test('the mode switches hide on scrolling down, only once a search has its results', async () => {
  jest
    .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
    .mockResolvedValue(true);
  const scroll = jest
    .spyOn(FlatList.prototype, 'scrollToOffset')
    .mockImplementation(() => {});
  quickSearch.mockResolvedValueOnce(page([member(1)], 1, 1, 1));
  const screen = await renderScreen();
  const list = () => screen.root.findByType(FlatList);
  const scrollTo = y =>
    act(async () =>
      list().props.onScroll({ nativeEvent: { contentOffset: { y } } }),
    );
  const shift = () => {
    const bar = screen.root.find(
      n => n.props.testID === 'search-modes' && typeof n.type === 'string',
    );
    return StyleSheet.flatten(bar.props.style).transform[0].translateY;
  };
  // The list leaves room for them at its top.
  expect(
    StyleSheet.flatten(list().props.contentContainerStyle).paddingTop,
  ).toBe(94);
  expect(shift()).toBe(0);

  // Before a search they stay, however far the filters are scrolled.
  await scrollTo(400);
  expect(shift()).toBe(0);

  // They go before the scroll to the results, however short it is.
  await screen.choose('Religion', 'Hindu');
  await screen.press('button', 'Search Profiles');
  await act(async () =>
    screen.root
      .find(
        n =>
          typeof n.props.onLayout === 'function' &&
          []
            .concat(n.props.children)
            .some(child => child?.props?.children === 'Search Results'),
      )
      .props.onLayout({ nativeEvent: { layout: { y: 270 } } }),
  );
  expect(shift()).toBe(-94);
  await scrollTo(350);
  expect(shift()).toBe(0);
  await scrollTo(700);
  expect(shift()).toBe(-94);

  // A new search brings them back until it is complete.
  quickSearch.mockReturnValueOnce(new Promise(() => {}));
  await screen.press('button', 'Search Profiles');
  expect(shift()).toBe(0);
  await scrollTo(900);
  expect(shift()).toBe(0);
  scroll.mockRestore();
  AccessibilityInfo.isReduceMotionEnabled.mockRestore();
});
