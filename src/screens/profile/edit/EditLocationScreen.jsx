import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';

import { getCurrentMember } from '../../../api/authApi';
import {
  getCities,
  getRegistrationOptions,
  getStates,
} from '../../../api/optionsApi';
import { updateLocationProfile } from '../../../api/profileApi';
import AppButton from '../../../components/AppButton';
import AppSelect from '../../../components/AppSelect';
import AppTextInput from '../../../components/AppTextInput';
import PlaceField from '../../../components/PlaceField';
import Screen from '../../../components/Screen';
import { cardStyle } from '../../../components/profile/ProfileSectionCard';
import { useAuth } from '../../../context/AuthContext';
import usePlaces from '../../../hooks/usePlaces';
import { colors, spacing, typography } from '../../../theme';
import {
  firstFieldErrors,
  locationForm,
  locationPayload,
  placeId,
  placesWithCurrent,
  withCountry,
  withCurrent,
  withState,
} from './editProfileForm';

// Location: the old app's form awaiting redesign. Loads the profile
// (getCurrentMember, read only) and the countries (options/registration)
// together, with one Retry if either fails. Country, state and city work as
// in sign-up: states and cities load from the API (usePlaces) for the
// chosen country and state, matched by name, as places are stored as
// names; with no list the name is typed. Address and native place are
// text. Save sends only what changed (locationPayload) to PUT
// profile/location, shows the API's message and goes back.
export default function EditLocationScreen() {
  const { user, updateUser } = useAuth();
  const navigation = useNavigation();
  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState(null);
  const [countries, setCountries] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);
  const memberId = user?.id;

  const countryId = placeId(countries, form?.country_living_in);
  const states = usePlaces(getStates, countryId);
  const stateId = placeId(states.places, form?.state_living_in);
  const cities = usePlaces(getCities, stateId);

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const [member, lists] = await Promise.all([
        getCurrentMember(),
        getRegistrationOptions(),
      ]);
      if (!mounted.current) {
        return;
      }
      if (String(member?.id) !== String(memberId)) {
        throw new Error('');
      }
      const values = locationForm(member);
      setOriginal(values);
      setForm(values);
      setCountries(lists?.countries || []);
    } catch (err) {
      if (mounted.current) {
        setLoadError(err?.message || 'Unable to load your details.');
      }
    }
  }, [memberId]);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => {
      mounted.current = false;
    };
  }, [load]);

  const clear = (...keys) =>
    setFieldErrors(current => {
      const next = { ...current };
      keys.forEach(key => delete next[key]);
      return next;
    });

  const setField = key => value => {
    setForm(current => ({ ...current, [key]: value }));
    clear(key);
  };

  const save = async () => {
    if (saving || !form) {
      return;
    }
    Keyboard.dismiss();
    setError('');
    setFieldErrors({});
    const payload = locationPayload(form, original);
    if (!Object.keys(payload).length) {
      Alert.alert('No changes', 'You have not changed any details.');
      return;
    }
    setSaving(true);
    try {
      const result = await updateLocationProfile(payload);
      // Even if this screen has closed: the save happened.
      updateUser(result.member);
      if (!mounted.current) {
        return;
      }
      Alert.alert('Profile updated', result.message, [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      if (!mounted.current) {
        return;
      }
      const apiErrors = firstFieldErrors(err?.fieldErrors);
      setFieldErrors(apiErrors);
      setError(
        Object.keys(apiErrors).length
          ? ''
          : err?.message || 'Unable to save your details. Please try again.',
      );
    } finally {
      if (mounted.current) {
        setSaving(false);
      }
    }
  };

  if (!form || !countries) {
    return (
      <Screen edges={['left', 'right', 'bottom']} style={styles.center}>
        {loadError ? (
          <>
            <Text style={styles.error}>{loadError}</Text>
            <Pressable
              onPress={load}
              style={styles.retry}
              accessibilityRole="button"
              accessibilityLabel="Retry loading your details"
            >
              <Text style={styles.link}>Retry</Text>
            </Pressable>
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.muted}>Loading your details...</Text>
          </>
        )}
      </Screen>
    );
  }

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Location
      </Text>
      <Text style={styles.muted}>Where you live and your native place.</Text>

      <View style={styles.card}>
        <AppSelect
          label="Country"
          value={form.country_living_in}
          options={withCurrent(
            countries.map(c => c.name),
            original.country_living_in,
          )}
          onChange={value => {
            setForm(current => withCountry(current, value));
            clear('country_living_in', 'state_living_in', 'city_living_in');
          }}
          error={fieldErrors.country_living_in}
        />
        {form.country_living_in ? (
          <PlaceField
            label="State"
            value={form.state_living_in}
            list={placesWithCurrent(states.places, original.state_living_in)}
            loading={states.loading}
            onSelect={value => {
              setForm(current => withState(current, value));
              clear('state_living_in', 'city_living_in');
            }}
            onType={value => {
              setForm(current => withState(current, value));
              clear('state_living_in', 'city_living_in');
            }}
            error={fieldErrors.state_living_in}
          />
        ) : null}
        {form.state_living_in ? (
          <PlaceField
            label="City"
            value={form.city_living_in}
            list={
              stateId
                ? placesWithCurrent(cities.places, original.city_living_in)
                : []
            }
            loading={states.loading || cities.loading}
            onSelect={setField('city_living_in')}
            onType={setField('city_living_in')}
            error={fieldErrors.city_living_in}
          />
        ) : null}
        <AppTextInput
          label="Residential Address"
          value={form.address_living_in}
          onChangeText={setField('address_living_in')}
          placeholder="Enter your address"
          maxLength={1000}
          multiline
          textAlignVertical="top"
          editable={!saving}
          error={fieldErrors.address_living_in}
        />
        <AppTextInput
          label="Native Place"
          value={form.native_place}
          onChangeText={setField('native_place')}
          placeholder="e.g. Palampur"
          autoCapitalize="words"
          maxLength={255}
          editable={!saving}
          error={fieldErrors.native_place}
        />
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <AppButton
        title="Save Changes"
        onPress={save}
        loading={saving}
        style={styles.button}
      />
    </Screen>
  );
}

// Layout only: the visual design is still to come.
const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xl },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  title: { ...typography.title, color: colors.heading },
  muted: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  link: { ...typography.label, color: colors.primary },
  error: {
    ...typography.body,
    color: colors.error,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  retry: { minHeight: 44, justifyContent: 'center' },
  // The fields sit in cards (cardStyle, with its shadow). The cards' own gap
  // is dropped: each field already has its margin.
  card: {
    ...cardStyle,
    gap: 0,
    paddingBottom: spacing.xs,
    marginBottom: spacing.md,
  },
  button: { marginTop: spacing.sm },
});
