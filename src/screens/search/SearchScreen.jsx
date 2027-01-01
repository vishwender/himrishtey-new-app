import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Keyboard,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import {
  GraduationCap,
  Hash,
  IdCard,
  Leaf,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  User,
  Users,
} from 'lucide-react-native';

import { getMemberProfile } from '../../api/memberApi';
import { getCities, getStates } from '../../api/optionsApi';
import { advancedSearch, quickSearch } from '../../api/searchApi';
import AppButton from '../../components/AppButton';
import AppHeader from '../../components/AppHeader';
import AppSelect from '../../components/AppSelect';
import AppTextInput from '../../components/AppTextInput';
import Screen from '../../components/Screen';
import TopiLoader from '../../components/TopiLoader';
import MemberCard from '../../components/home/MemberCard';
import { cardStyle } from '../../components/profile/ProfileSectionCard';
import SectionTitle from '../../components/profile/SectionTitle';
import { useAuth } from '../../context/AuthContext';
import { queryKeys } from '../../query/keys';
import useRegistrationOptions from '../../query/useRegistrationOptions';
import useMemberActions from '../../hooks/useMemberActions';
import useHideOnScroll from '../../hooks/useHideOnScroll';
import usePlaces from '../../hooks/usePlaces';
import useReduceMotion from '../../hooks/useReduceMotion';
import {
  PRESSED_ICON_SCALE,
  PRESS_SPRING,
  springTo,
} from '../../components/tabMotion';
import { logEvent } from '../../services/analytics';
import { profileIds, registerProfileList } from '../../services/profileQueue';
import { colors, iconColor, radius, spacing, typography } from '../../theme';
import { ownMaritalStatuses } from '../auth/signup/signupForm';
import { memberKey, mergeProfiles } from '../home/discoverFeed';
import {
  FAMILY_STATUSES,
  FAMILY_TYPES,
  INITIAL_FILTERS,
  JOB_LOCATION_MAX,
  MODES,
  YES_NO,
  ageOptions,
  casteOptions,
  searchParams,
  validateProfileId,
  validateSearch,
  withNoFilter,
} from './searchForm';

// The search results, for the member profile's Next button.
const SEARCH_LIST = 'search';

const MODE_ICONS = {
  quick: Search,
  advanced: SlidersHorizontal,
  profile: Hash,
};
const MODE_HIT_SLOP = { top: 4, bottom: 4 };
const AGES = withNoFilter(ageOptions());

// The title line and mode switches, until measured (styles.top and modes).
const BAR_HEIGHT = spacing.md * 3 + typography.body.lineHeight + 36;

// Search tab: Quick, Advanced and Profile ID modes. Quick and Advanced show
// their filters (lists from options/registration, "Any" = not sent) with
// the results below (20 a page, more on scroll, pull to refresh); Profile ID
// checks the ID exists, then opens MemberProfile. Result cards open the
// profile; their buttons toggle (useMemberActions): Send Interest / Cancel
// Interest (asks first) and Shortlist / Shortlisted, through the relation
// mutations, which every other screen reads too. Results carry no interest
// or shortlist state, so a card starts as not acted on unless this session
// has acted on its member (here, on Discover or on the profile).
export default function SearchScreen() {
  const navigation = useNavigation();
  const { user } = useAuth();
  const memberId = user?.id ?? null;
  const queryClient = useQueryClient();
  const [mode, setMode] = useState('quick');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [profileId, setProfileId] = useState('');
  // Checking a profile ID (Profile ID mode).
  const [finding, setFinding] = useState(false);
  // The search shown: {id, mode, params}, or null. Each press of Search is
  // a new id, so it fetches afresh.
  const [search, setSearch] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const { stateFor, toggleInterest, toggleShortlist, busyMember } =
    useMemberActions();

  const searchCount = useRef(0);
  const alive = useRef(true);
  const listRef = useRef(null);
  // Set by a new search: once its results heading is laid out, the list
  // scrolls to it.
  const scrollPendingRef = useRef(false);

  // The filter lists (options/registration), cached for the session.
  const optionsQuery = useRegistrationOptions();
  const options = optionsQuery.data ?? null;
  const optionsError =
    optionsQuery.isError && !options
      ? optionsQuery.error?.message || 'Unable to load the search filters.'
      : '';

  // The results of `search`, 20 a page by page number, cached. Not
  // refetched when the app returns to the foreground (pull to refresh does).
  const resultsQuery = useInfiniteQuery({
    queryKey: queryKeys.search(memberId, search?.id),
    queryFn: ({ pageParam }) =>
      (search.mode === 'quick' ? quickSearch : advancedSearch)(
        search.params,
        pageParam,
      ),
    initialPageParam: 1,
    getNextPageParam: last =>
      last.page < last.lastPage ? last.page + 1 : undefined,
    enabled: Boolean(search) && memberId != null,
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });
  const pages = search ? resultsQuery.data?.pages : undefined;
  const results = useMemo(
    () =>
      pages
        ? {
            members: mergeProfiles(
              [],
              pages.flatMap(page => page.members),
            ),
            total: pages[pages.length - 1].total,
          }
        : null,
    [pages],
  );
  // Once a search has its results, the mode switches slide away while scrolling
  // down and return on scrolling up; until then they stay. They lie over the
  // list, whose content leaves room for them at its top.
  const reduceMotion = useReduceMotion();
  const bar = useHideOnScroll(reduceMotion, {
    initialHeight: BAR_HEIGHT,
    enabled: mode !== 'profile' && Boolean(results),
  });
  // The first page of a search is loading.
  const loading =
    Boolean(search) && resultsQuery.isPending && resultsQuery.isFetching;

  const states = usePlaces(
    getStates,
    mode === 'advanced' ? filters.country_id : null,
  );
  const cities = usePlaces(
    getCities,
    mode === 'advanced' ? filters.state_id : null,
  );

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // A failed search (or refresh) shows its field errors under the age and
  // height ranges, or its message above the button; a failed next page has
  // its own retry in the footer.
  const searchError =
    resultsQuery.isError && !resultsQuery.isFetchNextPageError
      ? resultsQuery.error
      : null;
  useEffect(() => {
    if (!searchError) {
      return;
    }
    scrollPendingRef.current = false;
    const fields = searchError.fieldErrors || {};
    const firstOf = key =>
      fields[key] ? [].concat(fields[key])[0] : undefined;
    setErrors({
      age_to: firstOf('age_to'),
      height_to: firstOf('height_to'),
    });
    setFormError(
      firstOf('search') ||
        (firstOf('age_to') || firstOf('height_to')
          ? ''
          : searchError.message) ||
        'Search failed. Please try again.',
    );
  }, [searchError]);

  const set = useCallback((field, value) => {
    setFilters(previous => ({ ...previous, [field]: value }));
    setErrors(previous =>
      previous[field] ? { ...previous, [field]: undefined } : previous,
    );
    setFormError('');
  }, []);

  const chooseReligion = value => {
    set('religion', value);
    set('cast', '');
  };

  const chooseCountry = name => {
    const country = options?.countries?.find(c => c.name === name);
    setFilters(previous => ({
      ...previous,
      country_living_in: name,
      country_id: country?.id ?? null,
      state_living_in: '',
      state_id: null,
      city_living_in: '',
    }));
  };

  const chooseState = name => {
    const state = states.places?.find(s => s.name === name);
    setFilters(previous => ({
      ...previous,
      state_living_in: name,
      state_id: state?.id ?? null,
      city_living_in: '',
    }));
  };

  const changeMode = next => {
    scrollPendingRef.current = false;
    setMode(next);
    setSearch(null);
    setErrors({});
    setFormError('');
  };

  const findProfile = async () => {
    const message = validateProfileId(profileId);
    setErrors({ profile_id: message || undefined });
    if (message) {
      return;
    }
    const id = profileId.trim();
    // Analytics: the mode only, never the ID or filter values.
    logEvent('search', { mode: 'profile_id' });
    // Your own ID opens My Profile: the API refuses every action on it.
    if (
      user?.profile_id &&
      id.toUpperCase() === String(user.profile_id).trim().toUpperCase()
    ) {
      navigation.navigate('MyProfile');
      return;
    }
    setFinding(true);
    try {
      await getMemberProfile(id);
      if (alive.current) {
        navigation.navigate('MemberProfile', { profileId: id });
      }
    } catch (err) {
      if (alive.current) {
        setErrors({ profile_id: err?.message || 'Profile not found.' });
      }
    } finally {
      if (alive.current) {
        setFinding(false);
      }
    }
  };

  const runSearch = () => {
    Keyboard.dismiss();
    if (mode === 'profile') {
      findProfile();
      return;
    }
    const found = validateSearch(mode, filters, options?.annual_incomes || []);
    const { form, ...fieldErrors } = found;
    setErrors(fieldErrors);
    setFormError(form || '');
    if (Object.keys(found).length) {
      return;
    }
    scrollPendingRef.current = true;
    searchCount.current += 1;
    logEvent('search', { mode });
    setSearch({
      id: searchCount.current,
      mode,
      params: searchParams(mode, filters),
    });
  };

  const loadMore = () => {
    if (
      search &&
      resultsQuery.hasNextPage &&
      !resultsQuery.isFetching &&
      !resultsQuery.isFetchNextPageError
    ) {
      resultsQuery.fetchNextPage();
    }
  };

  // The results, for the member profile's Next button. Loading more from
  // there also retries a page that failed before.
  const listSource = useRef({ results, resultsQuery });
  listSource.current = { results, resultsQuery };
  useEffect(
    () =>
      registerProfileList(SEARCH_LIST, {
        ids: () => profileIds(listSource.current.results?.members),
        hasMore: () => Boolean(listSource.current.resultsQuery.hasNextPage),
        loadMore: async () => {
          const query = listSource.current.resultsQuery;
          if (query.hasNextPage && !query.isFetching) {
            await query.fetchNextPage();
          }
        },
      }),
    [],
  );

  // Pull to refresh starts the results again from their first page.
  const refresh = async () => {
    if (!search || resultsQuery.isFetching) {
      return;
    }
    setRefreshing(true);
    try {
      queryClient.setQueryData(queryKeys.search(memberId, search.id), data =>
        data
          ? {
              pages: data.pages.slice(0, 1),
              pageParams: data.pageParams.slice(0, 1),
            }
          : data,
      );
      await resultsQuery.refetch();
    } finally {
      if (alive.current) {
        setRefreshing(false);
      }
    }
  };

  const openMember = member => {
    if (member?.profile_id) {
      navigation.navigate('MemberProfile', {
        profileId: member.profile_id,
        listKey: SEARCH_LIST,
      });
    }
  };

  const renderFilters = () => {
    if (mode === 'profile') {
      return (
        <FilterSection title="Search by Profile ID" icon={IdCard}>
          <AppTextInput
            label="Profile ID"
            value={profileId}
            onChangeText={value => {
              setProfileId(value);
              setErrors({});
            }}
            placeholder="e.g. HIM12345"
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={runSearch}
            error={errors.profile_id}
          />
        </FilterSection>
      );
    }
    if (!options) {
      return optionsError ? (
        <View style={styles.center}>
          <Text style={styles.error}>{optionsError}</Text>
          <AppButton
            title="Retry"
            variant="secondary"
            onPress={() => optionsQuery.refetch()}
          />
        </View>
      ) : (
        <ActivityIndicator style={styles.loader} color={colors.primary} />
      );
    }
    const advanced = mode === 'advanced';
    return (
      <>
        <FilterSection title="Basic Details" icon={User}>
          <Range
            label="Age"
            from={filters.age_from}
            to={filters.age_to}
            options={AGES}
            onFrom={v => set('age_from', v)}
            onTo={v => set('age_to', v)}
            error={errors.age_to}
          />
          {advanced ? (
            <Range
              label="Height"
              from={filters.height_from}
              to={filters.height_to}
              options={withNoFilter(options.heights)}
              onFrom={v => set('height_from', v)}
              onTo={v => set('height_to', v)}
              error={errors.height_to}
            />
          ) : null}
          <AppSelect
            label="Religion"
            value={filters.religion}
            options={withNoFilter(options.religions)}
            onChange={chooseReligion}
          />
          <AppSelect
            label="Caste"
            value={filters.cast}
            options={withNoFilter(
              casteOptions(options.castes, filters.religion),
            )}
            onChange={v => set('cast', v)}
          />
          <AppSelect
            label="Marital status"
            value={filters.marital_status}
            options={withNoFilter(ownMaritalStatuses(options.marital_statuses))}
            onChange={v => set('marital_status', v)}
          />
        </FilterSection>
        {advanced ? (
          <>
            <FilterSection title="Community" order={1} icon={Sparkles}>
              <AppSelect
                label="Mother tongue"
                value={filters.mother_tongue}
                options={withNoFilter(options.mother_tongues)}
                onChange={v => set('mother_tongue', v)}
              />
              <AppSelect
                label="Manglik"
                value={filters.manglik}
                options={withNoFilter(options.manglik)}
                onChange={v => set('manglik', v)}
              />
            </FilterSection>
            <FilterSection title="Location" order={2} icon={MapPin}>
              <AppSelect
                label="Country"
                value={filters.country_living_in}
                options={withNoFilter(options.countries.map(c => c.name))}
                onChange={chooseCountry}
              />
              <PlaceSelect
                label="State"
                parent="country"
                hasParent={Boolean(filters.country_id)}
                list={states}
                value={filters.state_living_in}
                onChange={chooseState}
              />
              <PlaceSelect
                label="City"
                parent="state"
                hasParent={Boolean(filters.state_id)}
                list={cities}
                value={filters.city_living_in}
                onChange={v => set('city_living_in', v)}
              />
            </FilterSection>
            <FilterSection
              title="Education & Career"
              order={3}
              icon={GraduationCap}
            >
              <AppSelect
                label="Education"
                value={filters.education}
                options={withNoFilter(options.educations)}
                onChange={v => set('education', v)}
              />
              <AppSelect
                label="Occupation"
                value={filters.occupation}
                options={withNoFilter(options.occupations)}
                onChange={v => set('occupation', v)}
              />
              <AppSelect
                label="Employed in"
                value={filters.employed_in}
                options={withNoFilter(options.employed_in)}
                onChange={v => set('employed_in', v)}
              />
              <AppTextInput
                label="Job location"
                value={filters.job_location}
                onChangeText={v => set('job_location', v)}
                placeholder="Any, e.g. Chandigarh"
                maxLength={JOB_LOCATION_MAX}
                autoCapitalize="words"
                returnKeyType="search"
                onSubmitEditing={runSearch}
              />
              <Range
                label="Annual income"
                from={filters.annual_income_from}
                to={filters.annual_income_to}
                options={withNoFilter(options.annual_incomes)}
                onFrom={v => set('annual_income_from', v)}
                onTo={v => set('annual_income_to', v)}
                error={errors.annual_income_to}
              />
            </FilterSection>
            <FilterSection title="Family" order={4} icon={Users}>
              <AppSelect
                label="Family type"
                value={filters.family_type}
                options={withNoFilter(FAMILY_TYPES)}
                onChange={v => set('family_type', v)}
              />
              <AppSelect
                label="Family status"
                value={filters.family_status}
                options={withNoFilter(FAMILY_STATUSES)}
                onChange={v => set('family_status', v)}
              />
            </FilterSection>
            <FilterSection title="Lifestyle" order={5} icon={Leaf}>
              <AppSelect
                label="Smoking"
                value={filters.is_smoking}
                options={withNoFilter(YES_NO)}
                onChange={v => set('is_smoking', v)}
              />
              <AppSelect
                label="Drinking"
                value={filters.is_drinking}
                options={withNoFilter(YES_NO)}
                onChange={v => set('is_drinking', v)}
              />
            </FilterSection>
          </>
        ) : null}
      </>
    );
  };

  // After a press of Search: first down to the topi, as far as the list goes,
  // then to the results' heading. Both sit in the list's header, which starts
  // below the room left for the mode switches. Those still show above the
  // topi, but hide for the results, which take their place.
  const scrollTo = offset =>
    listRef.current?.scrollToOffset({
      offset: Math.max(0, offset - spacing.md),
      animated: true,
    });
  const scrollToLoader = event => {
    if (scrollPendingRef.current) {
      scrollTo(event?.nativeEvent?.layout?.y ?? 0);
    }
  };
  const scrollToResults = event => {
    if (scrollPendingRef.current) {
      scrollPendingRef.current = false;
      bar.hideForScroll();
      scrollTo(bar.height + (event?.nativeEvent?.layout?.y ?? 0));
    }
  };

  // A message above the Search button pushes it down, partly behind the tab
  // bar: scrolls just enough to show the whole button (and so the message).
  const viewportRef = useRef(0);
  const offsetRef = useRef(0);
  const onListScroll = event => {
    offsetRef.current = event.nativeEvent.contentOffset.y;
    bar.onScroll(event);
  };
  const keepButtonInView = event => {
    if (!formError || !viewportRef.current) {
      return;
    }
    const { y, height } = event.nativeEvent.layout;
    const offset = bar.height + y + height + spacing.md - viewportRef.current;
    if (offset > offsetRef.current) {
      listRef.current?.scrollToOffset({ offset, animated: true });
    }
  };

  const showResults = mode !== 'profile' && (results || loading);
  const members = mode !== 'profile' && results ? results.members : [];

  const header = (
    <View style={styles.form}>
      {renderFilters()}
      {formError ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {formError}
        </Text>
      ) : null}
      <View
        testID="search-button"
        style={formError ? undefined : styles.searchButton}
        onLayout={keepButtonInView}
      >
        <AppButton
          title={mode === 'profile' ? 'Find Profile' : 'Search Profiles'}
          icon={Search}
          iconAnimation="wiggle"
          size="small"
          onPress={runSearch}
          loading={mode === 'profile' ? finding : loading}
          disabled={mode !== 'profile' && !options}
        />
      </View>
      {showResults && results ? (
        <View style={styles.resultsHeader} onLayout={scrollToResults}>
          <Text style={styles.resultsTitle}>Search Results</Text>
          <Text style={styles.muted}>{`${results.total} matches`}</Text>
        </View>
      ) : null}
      {showResults && loading ? (
        <TopiLoader
          message="Finding your matches..."
          style={styles.loader}
          onLayout={scrollToLoader}
        />
      ) : null}
    </View>
  );

  const footer = () => {
    if (resultsQuery.isFetchingNextPage) {
      return <ActivityIndicator style={styles.loader} color={colors.primary} />;
    }
    if (search && resultsQuery.isFetchNextPageError) {
      return (
        <Pressable
          style={styles.center}
          accessibilityRole="button"
          onPress={() => resultsQuery.fetchNextPage()}
        >
          <Text style={styles.retry}>
            Unable to load more profiles. Tap to retry
          </Text>
        </Pressable>
      );
    }
    return null;
  };

  return (
    <Screen
      style={styles.screen}
      edges={['left', 'right']}
      header={<AppHeader title="Search" />}
    >
      <View style={styles.body}>
        <FlatList
          ref={listRef}
          data={members}
          keyExtractor={(item, index) => memberKey(item) || String(index)}
          renderItem={({ item }) => (
            <MemberCard
              member={item}
              tabId="search"
              busy={busyMember !== null}
              state={stateFor(item)}
              onViewProfile={() => openMember(item)}
              onInterest={() => toggleInterest(item)}
              onShortlist={() => toggleShortlist(item)}
            />
          )}
          ListHeaderComponent={header}
          ListEmptyComponent={
            results && !loading ? (
              <View style={styles.center}>
                <Text style={styles.resultsTitle}>No matching profiles</Text>
                <Text style={styles.muted}>
                  Try changing your search filters.
                </Text>
              </View>
            ) : null
          }
          ListFooterComponent={footer}
          contentContainerStyle={[styles.list, { paddingTop: bar.height }]}
          onScroll={onListScroll}
          onLayout={event => {
            viewportRef.current = event.nativeEvent.layout.height;
          }}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onEndReached={loadMore}
          onEndReachedThreshold={0.35}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              enabled={Boolean(search)}
              colors={[colors.primary]}
              progressViewOffset={bar.height}
            />
          }
          showsVerticalScrollIndicator={false}
        />
        <Animated.View
          testID="search-modes"
          style={[styles.bar, { transform: [{ translateY: bar.translateY }] }]}
          onLayout={bar.onLayout}
        >
          <View style={styles.top}>
            <Text style={styles.muted}>Find your perfect match</Text>
          </View>
          <View style={styles.modes} accessibilityRole="tablist">
            {MODES.map(item => (
              <ModeTab
                key={item.id}
                item={item}
                active={item.id === mode}
                onPress={() => changeMode(item.id)}
              />
            ))}
          </View>
        </Animated.View>
      </View>
    </Screen>
  );
}

// Two selects side by side with one error under them: "From: Any" and
// "To: Any" until chosen, their lists titled e.g. "Age from" and "Age to".
function Range({ label, from, to, options, onFrom, onTo, error }) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <AppSelect
          value={from}
          options={options}
          onChange={onFrom}
          placeholder={`${label} from`}
          emptyText="From: Any"
          style={styles.half}
        />
        <AppSelect
          value={to}
          options={options}
          onChange={onTo}
          placeholder={`${label} to`}
          emptyText="To: Any"
          error={error}
          style={styles.half}
        />
      </View>
    </View>
  );
}

// One group of filters: a card with its title and icon (as on the profile
// screens), so each section stands apart.
// One of the Quick / Advanced / Profile ID switches: its icon shrinks while
// pressed and springs back. It does not grow or lift when selected, as the
// tab bar's icons do: here it sits beside its label. hitSlop keeps the 36 dp
// pill's tap area at 44 dp.
function ModeTab({ item, active, onPress }) {
  const reduceMotion = useReduceMotion();
  const press = useRef(new Animated.Value(1)).current;
  const pressTo = toValue =>
    springTo(press, toValue, PRESS_SPRING, reduceMotion);
  const Icon = MODE_ICONS[item.id];
  const color = active ? colors.onPrimary : colors.textSecondary;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => pressTo(PRESSED_ICON_SCALE)}
      onPressOut={() => pressTo(1)}
      hitSlop={MODE_HIT_SLOP}
      style={[styles.mode, active && styles.modeActive]}
      accessibilityRole="tab"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: active }}
    >
      <Animated.View style={{ transform: [{ scale: press }] }}>
        <Icon size={16} color={active ? color : iconColor(Icon)} />
      </Animated.View>
      <Text style={[styles.modeText, { color }]}>{item.label}</Text>
    </Pressable>
  );
}

// A filter card. Its icon pops in when the card first shows, `order` steps
// (80 ms each) after the first, so the cards' icons follow one another.
const POP_STEP = 80;
function FilterSection({ title, icon, order = 0, children }) {
  return (
    <View style={styles.card}>
      <SectionTitle
        title={title}
        icon={icon}
        style={styles.cardTitle}
        popIn={order * POP_STEP}
      />
      {children}
    </View>
  );
}

// State or City: always shown, greyed out with a hint until its parent
// (country or state) is picked and its list has loaded.
function PlaceSelect({ label, parent, hasParent, list, value, onChange }) {
  const names = (list.places || []).map(place => place.name);
  const noun = label === 'State' ? 'states' : 'cities';
  let hint = null;
  if (!hasParent) {
    hint = `Choose a ${parent} first`;
  } else if (list.loading || list.places === null) {
    hint = 'Loading...';
  } else if (list.failed) {
    hint = `Unable to load ${noun}`;
  } else if (!names.length) {
    hint = `No ${noun} listed`;
  }
  return (
    <AppSelect
      label={label}
      value={hint ? '' : value}
      options={hint ? [] : withNoFilter(names)}
      onChange={onChange}
      disabled={Boolean(hint)}
      placeholder={hint || 'Select'}
    />
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  // Cuts off the bar as it slides up; once away, screen readers skip it too.
  body: { flex: 1, overflow: 'hidden' },
  // Solid, as the list passes behind it.
  bar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.background,
  },
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  modes: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  mode: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryTintBorder,
    backgroundColor: colors.surfaceSoft,
  },
  modeActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  modeText: typography.label,
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  form: { paddingBottom: spacing.lg },
  // Halves the last card's bottom margin, so in Quick the button fits above
  // the tabs on small phones.
  searchButton: { marginTop: -spacing.sm },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  card: {
    ...cardStyle,
    gap: 0,
    paddingBottom: spacing.xs,
    marginBottom: spacing.lg,
  },
  cardTitle: { marginBottom: spacing.md },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.xl,
  },
  resultsTitle: { ...typography.heading, color: colors.heading },
  muted: { ...typography.body, color: colors.textSecondary },
  error: { ...typography.body, color: colors.error, marginBottom: spacing.md },
  retry: { ...typography.label, color: colors.primary },
  center: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  loader: { marginVertical: spacing.xl },
});
