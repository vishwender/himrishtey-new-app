import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Hash, Search, SlidersHorizontal } from 'lucide-react-native';

import { addShortlist, sendInterest } from '../../api/discoverApi';
import { getMemberProfile } from '../../api/memberApi';
import {
  getCities,
  getRegistrationOptions,
  getStates,
} from '../../api/optionsApi';
import { advancedSearch, quickSearch } from '../../api/searchApi';
import AppButton from '../../components/AppButton';
import AppHeader from '../../components/AppHeader';
import AppSelect from '../../components/AppSelect';
import AppTextInput from '../../components/AppTextInput';
import Screen from '../../components/Screen';
import MemberCard from '../../components/home/MemberCard';
import usePlaces from '../../hooks/usePlaces';
import { notifyMemberActed } from '../../services/memberEvents';
import { colors, radius, spacing, typography } from '../../theme';
import { ownMaritalStatuses } from '../auth/signup/signupForm';
import { memberKey, mergeProfiles } from '../home/discoverFeed';
import {
  INITIAL_FILTERS,
  MODES,
  YES_NO,
  ageOptions,
  casteOptions,
  searchParams,
  validateProfileId,
  validateSearch,
  withNoFilter,
} from './searchForm';

const MODE_ICONS = {
  quick: Search,
  advanced: SlidersHorizontal,
  profile: Hash,
};
const AGES = withNoFilter(ageOptions());

// Search tab: Quick, Advanced and Profile ID modes. Quick and Advanced show
// their filters (lists from options/registration, "Any" = not sent) with
// the results below (20 a page, more on scroll, pull to refresh); Profile ID
// checks the ID exists, then opens MemberProfile. Result cards open the
// profile; Send Interest and Shortlist only add, confirm with a message and
// tell the Discover feed (memberEvents).
export default function SearchScreen() {
  const navigation = useNavigation();
  const [mode, setMode] = useState('quick');
  const [options, setOptions] = useState(null);
  const [optionsError, setOptionsError] = useState('');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [profileId, setProfileId] = useState('');
  const [results, setResults] = useState(null); // {members, page, lastPage, total}
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [moreError, setMoreError] = useState('');
  const [busyMember, setBusyMember] = useState(null);

  // Bumped by every new search and mode change, so stale pages are dropped.
  const requestRef = useRef(0);
  const lastSearchRef = useRef(null); // {mode, params}
  const pageBusyRef = useRef(false);
  const actionBusyRef = useRef(false);
  const alive = useRef(true);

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
      requestRef.current += 1;
    };
  }, []);

  const loadOptions = useCallback(async () => {
    setOptionsError('');
    try {
      const data = await getRegistrationOptions();
      if (alive.current) {
        setOptions(data);
      }
    } catch (err) {
      if (alive.current) {
        setOptionsError(err?.message || 'Unable to load the search filters.');
      }
    }
  }, []);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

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
    requestRef.current += 1;
    pageBusyRef.current = false;
    lastSearchRef.current = null;
    setMode(next);
    setResults(null);
    setErrors({});
    setFormError('');
    setMoreError('');
    setLoading(false);
    setLoadingMore(false);
    setRefreshing(false);
  };

  // Loads one page of the last search. kind: 'new' | 'more' | 'refresh'.
  const runPage = useCallback(async (search, page, kind) => {
    const request = kind === 'more' ? requestRef.current : ++requestRef.current;
    pageBusyRef.current = true;
    if (kind === 'more') {
      setLoadingMore(true);
    } else if (kind === 'refresh') {
      setRefreshing(true);
    } else {
      setLoading(true);
      setResults(null);
    }
    setMoreError('');
    try {
      const run = search.mode === 'quick' ? quickSearch : advancedSearch;
      const result = await run(search.params, page);
      if (!alive.current || request !== requestRef.current) {
        return;
      }
      setResults(previous => ({
        ...result,
        members: mergeProfiles(
          page === 1 ? [] : previous?.members || [],
          result.members,
        ),
      }));
    } catch (err) {
      if (!alive.current || request !== requestRef.current) {
        return;
      }
      if (kind === 'more') {
        setMoreError(err?.message || 'Unable to load more profiles.');
      } else {
        const fields = err?.fieldErrors || {};
        const firstOf = key =>
          fields[key] ? [].concat(fields[key])[0] : undefined;
        setErrors({
          age_to: firstOf('age_to'),
          height_to: firstOf('height_to'),
        });
        setFormError(
          firstOf('search') ||
            (firstOf('age_to') || firstOf('height_to') ? '' : err?.message) ||
            'Search failed. Please try again.',
        );
      }
    } finally {
      if (alive.current && request === requestRef.current) {
        pageBusyRef.current = false;
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    }
  }, []);

  const findProfile = async () => {
    const message = validateProfileId(profileId);
    setErrors({ profile_id: message || undefined });
    if (message) {
      return;
    }
    const id = profileId.trim();
    setLoading(true);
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
        setLoading(false);
      }
    }
  };

  const runSearch = () => {
    Keyboard.dismiss();
    if (mode === 'profile') {
      findProfile();
      return;
    }
    const found = validateSearch(mode, filters);
    const { form, ...fieldErrors } = found;
    setErrors(fieldErrors);
    setFormError(form || '');
    if (Object.keys(found).length) {
      return;
    }
    const search = { mode, params: searchParams(mode, filters) };
    lastSearchRef.current = search;
    runPage(search, 1, 'new');
  };

  const loadMore = () => {
    const search = lastSearchRef.current;
    if (
      !search ||
      !results ||
      pageBusyRef.current ||
      moreError ||
      results.page >= results.lastPage
    ) {
      return;
    }
    runPage(search, results.page + 1, 'more');
  };

  const refresh = () => {
    if (lastSearchRef.current && !pageBusyRef.current) {
      runPage(lastSearchRef.current, 1, 'refresh');
    }
  };

  const openMember = member => {
    if (member?.profile_id) {
      navigation.navigate('MemberProfile', { profileId: member.profile_id });
    }
  };

  // Send Interest / Shortlist on a result: add only (safe to repeat).
  const act = async (member, action, done, failureTitle) => {
    const id = Number(member?.id);
    if (!Number.isInteger(id) || id <= 0 || actionBusyRef.current) {
      return;
    }
    actionBusyRef.current = true;
    setBusyMember(String(id));
    try {
      await action(id);
      notifyMemberActed(id, true);
      Alert.alert(...done);
    } catch (err) {
      Alert.alert(failureTitle, err?.message || 'Please try again.');
    } finally {
      actionBusyRef.current = false;
      if (alive.current) {
        setBusyMember(null);
      }
    }
  };

  const handleInterest = member =>
    act(
      member,
      async id => {
        const data = await sendInterest(id);
        if (data?.sent !== true) {
          throw new Error('The interest was not confirmed. Please try again.');
        }
      },
      ['Interest sent', 'Your interest has been sent.'],
      'Unable to send interest',
    );

  const handleShortlist = member =>
    act(
      member,
      async id => {
        const data = await addShortlist(id);
        if (data?.shortlisted !== true) {
          throw new Error('The shortlist was not confirmed. Please try again.');
        }
      },
      ['Shortlisted', 'The profile has been added to your shortlist.'],
      'Unable to shortlist',
    );

  const renderFilters = () => {
    if (mode === 'profile') {
      return (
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
      );
    }
    if (!options) {
      return optionsError ? (
        <View style={styles.center}>
          <Text style={styles.error}>{optionsError}</Text>
          <AppButton title="Retry" variant="secondary" onPress={loadOptions} />
        </View>
      ) : (
        <ActivityIndicator style={styles.loader} color={colors.primary} />
      );
    }
    const advanced = mode === 'advanced';
    return (
      <>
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
          options={withNoFilter(casteOptions(options.castes, filters.religion))}
          onChange={v => set('cast', v)}
        />
        <AppSelect
          label="Marital status"
          value={filters.marital_status}
          options={withNoFilter(ownMaritalStatuses(options.marital_statuses))}
          onChange={v => set('marital_status', v)}
        />
        {advanced ? (
          <>
            <Text style={styles.section}>Community</Text>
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
            <Text style={styles.section}>Location</Text>
            <AppSelect
              label="Country"
              value={filters.country_living_in}
              options={withNoFilter(options.countries.map(c => c.name))}
              onChange={chooseCountry}
            />
            {filters.country_id && (states.loading || states.places?.length) ? (
              <AppSelect
                label="State"
                value={filters.state_living_in}
                options={withNoFilter((states.places || []).map(s => s.name))}
                onChange={chooseState}
                disabled={states.loading}
                placeholder={states.loading ? 'Loading...' : 'Select'}
              />
            ) : null}
            {filters.state_id && (cities.loading || cities.places?.length) ? (
              <AppSelect
                label="City"
                value={filters.city_living_in}
                options={withNoFilter((cities.places || []).map(c => c.name))}
                onChange={v => set('city_living_in', v)}
                disabled={cities.loading}
                placeholder={cities.loading ? 'Loading...' : 'Select'}
              />
            ) : null}
            <Text style={styles.section}>Education & Career</Text>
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
            <AppSelect
              label="Annual income"
              value={filters.annual_income}
              options={withNoFilter(options.annual_incomes)}
              onChange={v => set('annual_income', v)}
            />
            <Text style={styles.section}>Lifestyle</Text>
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
          </>
        ) : null}
      </>
    );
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
      <AppButton
        title={mode === 'profile' ? 'Find profile' : 'Search profiles'}
        icon={Search}
        onPress={runSearch}
        loading={loading && !results}
        disabled={mode !== 'profile' && !options}
      />
      {showResults && results ? (
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsTitle}>Search Results</Text>
          <Text style={styles.muted}>{`${results.total} matches`}</Text>
        </View>
      ) : null}
      {showResults && loading ? (
        <ActivityIndicator
          style={styles.loader}
          size="large"
          color={colors.primary}
        />
      ) : null}
    </View>
  );

  const footer = () => {
    if (loadingMore) {
      return <ActivityIndicator style={styles.loader} color={colors.primary} />;
    }
    if (moreError) {
      return (
        <Pressable
          style={styles.center}
          accessibilityRole="button"
          onPress={() => {
            setMoreError('');
            runPage(lastSearchRef.current, results.page + 1, 'more');
          }}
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
      header={<AppHeader title="Search Profiles" />}
    >
      <View style={styles.top}>
        <Text style={styles.muted}>Find your perfect match</Text>
      </View>
      <View style={styles.modes} accessibilityRole="tablist">
        {MODES.map(item => {
          const active = item.id === mode;
          const Icon = MODE_ICONS[item.id];
          const color = active ? colors.onPrimary : colors.textSecondary;
          return (
            <Pressable
              key={item.id}
              onPress={() => changeMode(item.id)}
              style={[styles.mode, active && styles.modeActive]}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: active }}
            >
              <Icon size={18} color={color} />
              <Text style={[styles.modeText, { color }]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <FlatList
        data={members}
        keyExtractor={(item, index) => memberKey(item) || String(index)}
        renderItem={({ item }) => (
          <MemberCard
            member={item}
            tabId="search"
            busy={busyMember !== null}
            onViewProfile={() => openMember(item)}
            onInterest={() => handleInterest(item)}
            onShortlist={() => handleShortlist(item)}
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
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={loadMore}
        onEndReachedThreshold={0.35}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            enabled={Boolean(lastSearchRef.current)}
            colors={[colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

// Two selects side by side ("From" / "To") with one error under them.
function Range({ label, from, to, options, onFrom, onTo, error }) {
  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <AppSelect
          value={from}
          options={options}
          onChange={onFrom}
          placeholder="From"
          style={styles.half}
        />
        <AppSelect
          value={to}
          options={options}
          onChange={onTo}
          placeholder="To"
          error={error}
          style={styles.half}
        />
      </View>
    </View>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  screen: { padding: 0 },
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
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  modeActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  modeText: typography.label,
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  form: { paddingBottom: spacing.lg },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  section: {
    ...typography.heading,
    color: colors.heading,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
  },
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
