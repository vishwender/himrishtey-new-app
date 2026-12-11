import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Lock, Mail, Phone, User } from 'lucide-react-native';

import { getCities, getStates } from '../../../api/optionsApi';
import AppCheckbox from '../../../components/AppCheckbox';
import AppChipGroup from '../../../components/AppChipGroup';
import AppDateInput from '../../../components/AppDateInput';
import AppSelect from '../../../components/AppSelect';
import AppTextInput from '../../../components/AppTextInput';
import FieldError from '../../../components/FieldError';
import { brand, colors, spacing, typography } from '../../../theme';
import {
  HOURS,
  MIN_PASSWORD_LENGTH,
  MINUTES,
  PERIODS,
  castesFor,
  dobLimits,
  dobParts,
  dobValue,
} from './signupForm';

// Each step gets: form, set(field, value), errors, options (from the API).

// The terms label is laid out word by word so the link can be its own
// element with a drawn underline: Android drops textDecorationLine on a
// pressable nested Text once it re-renders (seen on a OnePlus, RN 0.87).
const TERMS_LEAD = 'I have read and agree to the'.split(' ');

function Row({ children }) {
  return <View style={styles.row}>{children}</View>;
}

export function AccountStep({ form, set, errors, options }) {
  const limits = useMemo(() => dobLimits(), []);
  return (
    <>
      <AppChipGroup
        label="Profile created for"
        value={form.profile_created_for}
        options={options.profile_created_for}
        onChange={v => set('profile_created_for', v)}
        error={errors.profile_created_for}
      />
      <AppChipGroup
        label="Gender"
        value={form.gender}
        options={options.genders}
        onChange={v => set('gender', v)}
        error={errors.gender}
      />
      <AppTextInput
        label="Full name"
        placeholder="Enter full name"
        icon={User}
        value={form.full_name}
        onChangeText={v => set('full_name', v)}
        autoCapitalize="words"
        textContentType="name"
        autoComplete="name"
        error={errors.full_name}
      />
      <AppDateInput
        label="Date of birth"
        value={dobValue(form)}
        onChange={value =>
          Object.entries(dobParts(value)).forEach(([field, part]) =>
            set(field, part),
          )
        }
        minimumDate={limits.minimumDate}
        maximumDate={limits.maximumDate}
        defaultDate={limits.defaultDate}
        error={errors.dob}
      />
      <AppTextInput
        label="Mobile number"
        placeholder="Enter 10-digit mobile number"
        icon={Phone}
        value={form.mobile_number}
        onChangeText={v =>
          set('mobile_number', v.replace(/\D/g, '').slice(0, 10))
        }
        keyboardType="number-pad"
        textContentType="telephoneNumber"
        autoComplete="tel"
        maxLength={10}
        error={errors.mobile_number}
      />
      <AppTextInput
        label="Email"
        placeholder="Enter email address"
        icon={Mail}
        value={form.email}
        onChangeText={v => set('email', v)}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="emailAddress"
        autoComplete="email"
        error={errors.email}
      />
      <AppTextInput
        label="Password"
        placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
        icon={Lock}
        value={form.password}
        onChangeText={v => set('password', v)}
        secureTextEntry
        textContentType="newPassword"
        autoComplete="new-password"
        error={errors.password}
      />
      <AppTextInput
        label="Confirm password"
        placeholder="Re-enter password"
        icon={Lock}
        value={form.password_confirmation}
        onChangeText={v => set('password_confirmation', v)}
        secureTextEntry
        textContentType="newPassword"
        error={errors.password_confirmation}
      />
      <AppCheckbox
        checked={form.terms_accepted}
        onChange={v => set('terms_accepted', v)}
        error={errors.terms_accepted}
        accessibilityLabel="I have read and agree to the Terms and Conditions"
      >
        {TERMS_LEAD.map((word, i) => (
          <Text key={i} style={styles.termsText}>
            {word}{' '}
          </Text>
        ))}
        <Pressable
          onPress={() => Linking.openURL(brand.links.terms).catch(() => {})}
          accessibilityRole="link"
          accessibilityLabel="Terms and Conditions"
          hitSlop={spacing.xs}
          style={styles.link}
        >
          <Text style={[styles.termsText, styles.linkText]}>
            Terms and Conditions
          </Text>
        </Pressable>
      </AppCheckbox>
    </>
  );
}

// Loads states for the country and cities for the state. When the API has
// no list for a place, falls back to typing the name.
function usePlaces(loader, parentId) {
  const [places, setPlaces] = useState(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!parentId) {
      setPlaces(null);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setFailed(false);
    loader(parentId)
      .then(list => active && setPlaces(list))
      .catch(() => active && (setPlaces([]), setFailed(true)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [loader, parentId]);

  return { places, loading, failed };
}

function PlaceField({ label, value, list, loading, onSelect, onType, error }) {
  if (loading) {
    return (
      <View style={styles.placeLoading}>
        <Text style={styles.label}>{label}</Text>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (list && list.length > 0) {
    return (
      <AppSelect
        label={label}
        value={value}
        options={list.map(p => p.name)}
        onChange={onSelect}
        error={error}
      />
    );
  }
  return (
    <AppTextInput
      label={label}
      placeholder={`Enter ${label.toLowerCase()}`}
      value={value}
      onChangeText={onType}
      autoCapitalize="words"
      error={error}
    />
  );
}

export function DetailsStep({ form, set, errors, options }) {
  const states = usePlaces(getStates, form.country_id);
  const cities = usePlaces(getCities, form.state_id);

  const chooseCountry = name => {
    const country = options.countries.find(c => c.name === name);
    set('country_living_in', name);
    set('country_id', country?.id ?? null);
    set('state_living_in', '');
    set('state_id', null);
    set('city_living_in', '');
  };

  const chooseState = name => {
    const state = states.places?.find(s => s.name === name);
    set('state_living_in', name);
    set('state_id', state?.id ?? null);
    set('city_living_in', '');
  };

  return (
    <>
      <Text style={styles.label}>Time of birth</Text>
      <Row>
        <AppSelect
          value={form.birth_hour}
          options={HOURS}
          placeholder="Hour"
          error={Boolean(errors.birth_time)}
          onChange={v => set('birth_hour', v)}
          style={styles.third}
        />
        <AppSelect
          value={form.birth_minute}
          options={MINUTES}
          placeholder="Min"
          error={Boolean(errors.birth_time)}
          onChange={v => set('birth_minute', v)}
          style={styles.third}
        />
        <AppSelect
          value={form.birth_period}
          options={PERIODS}
          placeholder="AM/PM"
          error={Boolean(errors.birth_time)}
          onChange={v => set('birth_period', v)}
          style={styles.third}
        />
      </Row>
      <FieldError message={errors.birth_time} style={styles.rowError} />
      <AppSelect
        label="Height"
        value={form.height}
        options={options.heights}
        onChange={v => set('height', v)}
        error={errors.height}
      />
      <AppSelect
        label="Country"
        value={form.country_living_in}
        options={options.countries.map(c => c.name)}
        onChange={chooseCountry}
        error={errors.country_living_in}
      />
      {form.country_living_in ? (
        <PlaceField
          label="State"
          value={form.state_living_in}
          list={states.places}
          loading={states.loading}
          onSelect={chooseState}
          onType={v => {
            set('state_living_in', v);
            set('state_id', null);
          }}
          error={errors.state_living_in}
        />
      ) : null}
      {form.state_living_in ? (
        <PlaceField
          label="City"
          value={form.city_living_in}
          list={form.state_id ? cities.places : []}
          loading={cities.loading}
          onSelect={v => set('city_living_in', v)}
          onType={v => set('city_living_in', v)}
          error={errors.city_living_in}
        />
      ) : null}
    </>
  );
}

export function CareerStep({ form, set, errors, options }) {
  return (
    <>
      <AppSelect
        label="Highest education"
        value={form.education}
        options={options.educations}
        onChange={v => set('education', v)}
        error={errors.education}
      />
      <AppSelect
        label="Employed in"
        value={form.employed_in}
        options={options.employed_in}
        onChange={v => set('employed_in', v)}
        error={errors.employed_in}
      />
      <AppSelect
        label="Occupation"
        value={form.occupation}
        options={options.occupations}
        onChange={v => set('occupation', v)}
        error={errors.occupation}
      />
      <AppSelect
        label="Annual income"
        value={form.annual_income}
        options={options.annual_incomes}
        onChange={v => set('annual_income', v)}
        error={errors.annual_income}
      />
    </>
  );
}

export function FamilyStep({ form, set, errors, options }) {
  const castes = useMemo(
    () => castesFor(options.castes, form.religion),
    [options.castes, form.religion],
  );
  return (
    <>
      <AppSelect
        label="Marital status"
        value={form.marital_status}
        options={options.marital_statuses}
        onChange={v => set('marital_status', v)}
        error={errors.marital_status}
      />
      <AppSelect
        label="Mother tongue"
        value={form.mother_tongue}
        options={options.mother_tongues}
        onChange={v => set('mother_tongue', v)}
        error={errors.mother_tongue}
      />
      <AppSelect
        label="Religion"
        value={form.religion}
        options={options.religions}
        onChange={v => {
          set('religion', v);
          set('cast', '');
        }}
        error={errors.religion}
      />
      <AppSelect
        label="Caste"
        value={form.cast}
        options={castes}
        onChange={v => set('cast', v)}
        disabled={!form.religion}
        placeholder={form.religion ? 'Select' : 'Choose a religion first'}
        error={errors.cast}
      />
      <AppSelect
        label="Manglik"
        value={form.manglik}
        options={options.manglik}
        onChange={v => set('manglik', v)}
        error={errors.manglik}
      />
      <AppSelect
        label="Horoscope needed"
        value={form.horoscope_needed}
        options={options.horoscope_needed}
        onChange={v => set('horoscope_needed', v)}
        error={errors.horoscope_needed}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  third: { flex: 1, marginBottom: spacing.sm },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs },
  termsText: { ...typography.body, color: colors.text },
  link: { borderBottomWidth: 1, borderBottomColor: colors.primary },
  linkText: { color: colors.primary },
  // Message under a row of fields (Time of birth), which have no own message.
  rowError: { marginTop: -spacing.xs, marginBottom: spacing.md },
  placeLoading: { marginBottom: spacing.lg },
});
