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
import {
  GraduationCap,
  Heart,
  Leaf,
  MapPin,
  Sparkles,
  User,
} from 'lucide-react-native';

import { getCurrentMember } from '../../../api/authApi';
import {
  getCities,
  getRegistrationOptions,
  getStates,
} from '../../../api/optionsApi';
import { updatePartnerPreferencesProfile } from '../../../api/profileApi';
import AppButton from '../../../components/AppButton';
import AppChipGroup from '../../../components/AppChipGroup';
import AppMultiSelect from '../../../components/AppMultiSelect';
import AppSelect from '../../../components/AppSelect';
import AppTextInput from '../../../components/AppTextInput';
import PlaceField from '../../../components/PlaceField';
import Screen from '../../../components/Screen';
import { cardStyle } from '../../../components/profile/ProfileSectionCard';
import SectionTitle from '../../../components/profile/SectionTitle';
import { useAuth } from '../../../context/AuthContext';
import usePlaces from '../../../hooks/usePlaces';
import { colors, spacing, typography } from '../../../theme';
import {
  ANY,
  DIETS,
  PARTNER_AGES,
  YES_NO,
  firstFieldErrors,
  multiChoices,
  partnerCasteChoices,
  partnerForm,
  partnerHeightChoices,
  partnerPayload,
  placeId,
  placesWithCurrent,
  validatePartner,
  withAny,
  withCurrent,
  withPartnerCountry,
  withPartnerState,
} from './editProfileForm';

// Partner Preferences: the old app's form awaiting redesign. Loads the
// profile (getCurrentMember, read only) and the option lists
// (options/registration) together, with one Retry if either fails.
// Looking for, religion, caste (of the picked religions), mother tongue,
// education and occupation (the Employed in list, which matches what
// members stored) are multi-picks from the API's lists, each with Any;
// age (18-70), height and income are From/To dropdowns; country, state
// and city work as in Location; manglik, horoscope, diet, smoking and
// drinking are chips. Stored values outside the lists are kept. Save
// checks the changed ranges (validatePartner), sends only what changed
// (partnerPayload) to PUT profile/partner-preferences, shows the API's
// message and goes back.
export default function EditPartnerPreferencesScreen() {
  const { user, updateUser } = useAuth();
  const navigation = useNavigation();
  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState(null);
  const [options, setOptions] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);
  const memberId = user?.id;

  const countryId = placeId(options?.countries, form?.partner_country);
  const states = usePlaces(getStates, countryId);
  const stateId = placeId(states.places, form?.partner_state);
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
      const values = partnerForm(member, lists || {});
      setOriginal(values);
      setForm(values);
      setOptions(lists || {});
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
    const errors = validatePartner(form, original, options);
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      return;
    }
    const payload = partnerPayload(form, original);
    if (!Object.keys(payload).length) {
      Alert.alert('No changes', 'You have not changed any details.');
      return;
    }
    setSaving(true);
    try {
      const result = await updatePartnerPreferencesProfile(payload);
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

  if (!form || !options) {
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

  const multi = (key, label, list) => (
    <AppMultiSelect
      label={label}
      value={form[key]}
      options={multiChoices(list, form[key])}
      exclusive={ANY}
      onChange={setField(key)}
      error={fieldErrors[key]}
    />
  );

  const chips = (key, label, list) => (
    <AppChipGroup
      label={label}
      value={form[key]}
      options={withCurrent(list, original[key])}
      onChange={setField(key)}
      error={fieldErrors[key]}
    />
  );

  const range = (label, from, to, list) => (
    <>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <View style={styles.half}>
          <Text style={styles.end}>From</Text>
          <AppSelect
            value={form[from]}
            options={list(original[from])}
            placeholder="From"
            onChange={value => {
              setForm(current => ({ ...current, [from]: value }));
              clear(from, to);
            }}
            error={fieldErrors[from]}
          />
        </View>
        <View style={styles.half}>
          <Text style={styles.end}>To</Text>
          <AppSelect
            value={form[to]}
            options={list(original[to])}
            placeholder="To"
            onChange={value => {
              setForm(current => ({ ...current, [to]: value }));
              clear(from, to);
            }}
            error={fieldErrors[to]}
          />
        </View>
      </View>
    </>
  );

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Partner Preferences
      </Text>
      <Text style={styles.muted}>What you are looking for in a partner.</Text>

      <View style={styles.card}>
        <SectionTitle
          title="Basic Preferences"
          icon={User}
          style={styles.cardTitle}
        />
        {multi('looking_for', 'Looking For', withAny(options.marital_statuses))}
        {range('Age', 'partner_age_from', 'partner_age_to', current =>
          withCurrent(PARTNER_AGES, current),
        )}
        {range('Height', 'partner_height_from', 'partner_height_to', current =>
          partnerHeightChoices(options.heights, current),
        )}
      </View>

      <View style={styles.card}>
        <SectionTitle
          title="Religion & Community"
          icon={Sparkles}
          style={styles.cardTitle}
        />
        {multi('partner_religion', 'Religion', withAny(options.religions))}
        {multi(
          'partner_cast',
          'Caste',
          partnerCasteChoices(options.castes, form.partner_religion),
        )}
        {multi(
          'partner_mothertongue',
          'Mother Tongue',
          withAny(options.mother_tongues),
        )}
        {chips('is_partner_manglik', 'Manglik', withAny(options.manglik || []))}
        {chips('horoscope_needed', 'Horoscope Needed', YES_NO)}
      </View>

      <View style={styles.card}>
        <SectionTitle title="Location" icon={MapPin} style={styles.cardTitle} />
        <AppSelect
          label="Country"
          value={form.partner_country}
          options={withCurrent(
            (options.countries || []).map(c => c.name),
            original.partner_country,
          )}
          onChange={value => {
            setForm(current => withPartnerCountry(current, value));
            clear('partner_country', 'partner_state', 'partner_city');
          }}
          error={fieldErrors.partner_country}
        />
        {form.partner_country ? (
          <PlaceField
            label="State"
            value={form.partner_state}
            list={placesWithCurrent(states.places, original.partner_state)}
            loading={states.loading}
            onSelect={value => {
              setForm(current => withPartnerState(current, value));
              clear('partner_state', 'partner_city');
            }}
            onType={value => {
              setForm(current => withPartnerState(current, value));
              clear('partner_state', 'partner_city');
            }}
            error={fieldErrors.partner_state}
          />
        ) : null}
        {form.partner_state ? (
          <PlaceField
            label="City"
            value={form.partner_city}
            list={
              stateId
                ? placesWithCurrent(cities.places, original.partner_city)
                : []
            }
            loading={states.loading || cities.loading}
            onSelect={setField('partner_city')}
            onType={setField('partner_city')}
            error={fieldErrors.partner_city}
          />
        ) : null}
      </View>

      <View style={styles.card}>
        <SectionTitle
          title="Education & Career"
          icon={GraduationCap}
          style={styles.cardTitle}
        />
        {multi('partner_education', 'Education', withAny(options.educations))}
        {multi(
          'partner_occupation',
          'Occupation',
          withAny(options.employed_in),
        )}
        {range(
          'Annual Income',
          'partner_annual_income_from',
          'partner_annual_income_to',
          current => withCurrent(options.annual_incomes || [], current),
        )}
      </View>

      <View style={styles.card}>
        <SectionTitle title="Lifestyle" icon={Leaf} style={styles.cardTitle} />
        {chips('partner_diet', 'Diet', withAny(DIETS))}
        {chips('is_partner_smoking', 'Smoking', withAny(YES_NO))}
        {chips('is_partner_drinking', 'Drinking', withAny(YES_NO))}
      </View>

      <View style={styles.card}>
        <SectionTitle
          title="About My Partner"
          icon={Heart}
          style={styles.cardTitle}
        />
        <AppTextInput
          label="Describe Your Ideal Partner"
          value={form.about_my_partner}
          onChangeText={setField('about_my_partner')}
          placeholder="The qualities you are looking for"
          maxLength={3000}
          multiline
          textAlignVertical="top"
          editable={!saving}
          error={fieldErrors.about_my_partner}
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
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.md },
  half: { flex: 1 },
  end: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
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
  cardTitle: { marginBottom: spacing.md },
  button: { marginTop: spacing.sm },
});
