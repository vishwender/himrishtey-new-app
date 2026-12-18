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
import { HeartHandshake, Info, Users, UsersRound } from 'lucide-react-native';

import { getCurrentMember } from '../../../api/authApi';
import { updateFamilyProfile } from '../../../api/profileApi';
import AppButton from '../../../components/AppButton';
import AppChipGroup from '../../../components/AppChipGroup';
import AppSelect from '../../../components/AppSelect';
import AppTextInput from '../../../components/AppTextInput';
import Screen from '../../../components/Screen';
import { cardStyle } from '../../../components/profile/ProfileSectionCard';
import SectionTitle from '../../../components/profile/SectionTitle';
import { useAuth } from '../../../context/AuthContext';
import { colors, spacing, typography } from '../../../theme';
import {
  FAMILY_STATUSES,
  FAMILY_TYPES,
  SIBLING_COUNTS,
  familyForm,
  familyPayload,
  firstFieldErrors,
  marriedChoices,
  validateFamily,
  withCurrent,
  withSiblingTotal,
} from './editProfileForm';

const SIBLING_FIELDS = [
  [
    'no_of_brothers',
    'Number of Brothers',
    'married_brothers',
    'Married Brothers',
  ],
  ['no_of_sisters', 'Number of Sisters', 'married_sisters', 'Married Sisters'],
];

// Family Details: the old app's form awaiting redesign. Loads the profile
// once (getCurrentMember, read only). Family type and status are fixed
// lists (the API has none; a stored value outside them is kept); parents,
// family income and about family are text; sibling counts are 0-20, with
// married ones no more than the total (and locked at 0 when the total is
// 0). Save checks the changed counts (validateFamily), sends only what
// changed (familyPayload) to PUT profile/family, shows the API's message
// and goes back.
export default function EditFamilyScreen() {
  const { user, updateUser } = useAuth();
  const navigation = useNavigation();
  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const mounted = useRef(true);
  const memberId = user?.id;

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const member = await getCurrentMember();
      if (!mounted.current) {
        return;
      }
      if (String(member?.id) !== String(memberId)) {
        throw new Error('');
      }
      const values = familyForm(member);
      setOriginal(values);
      setForm(values);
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
    const errors = validateFamily(form, original);
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      return;
    }
    const payload = familyPayload(form, original);
    if (!Object.keys(payload).length) {
      Alert.alert('No changes', 'You have not changed any details.');
      return;
    }
    setSaving(true);
    try {
      const result = await updateFamilyProfile(payload);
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

  if (!form) {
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

  const text = (key, label, props = {}) => (
    <AppTextInput
      label={label}
      value={form[key]}
      onChangeText={setField(key)}
      maxLength={255}
      editable={!saving}
      error={fieldErrors[key]}
      {...props}
    />
  );

  return (
    <Screen scroll edges={['left', 'right', 'bottom']} style={styles.content}>
      <Text style={styles.title} accessibilityRole="header">
        Family Details
      </Text>
      <Text style={styles.muted}>Your parents and family background.</Text>

      <View style={styles.card}>
        <SectionTitle title="Family" icon={Users} style={styles.cardTitle} />
        <AppChipGroup
          label="Family Type"
          value={form.family_type}
          options={withCurrent(FAMILY_TYPES, original.family_type)}
          onChange={setField('family_type')}
          error={fieldErrors.family_type}
        />
        <AppChipGroup
          label="Family Status"
          value={form.family_status}
          options={withCurrent(FAMILY_STATUSES, original.family_status)}
          onChange={setField('family_status')}
          error={fieldErrors.family_status}
        />
        {text('family_income', 'Family Income', {
          placeholder: 'e.g. 10 Lakh',
          maxLength: 100,
        })}
      </View>

      <View style={styles.card}>
        <SectionTitle
          title="Parents"
          icon={HeartHandshake}
          style={styles.cardTitle}
        />
        {text('father_name', "Father's Name", { autoCapitalize: 'words' })}
        {text('father_occupation', "Father's Occupation")}
        {text('mother_name', "Mother's Name", { autoCapitalize: 'words' })}
        {text('mother_occupation', "Mother's Occupation")}
      </View>

      <View style={styles.card}>
        <SectionTitle
          title="Siblings"
          icon={UsersRound}
          style={styles.cardTitle}
        />
        {SIBLING_FIELDS.map(
          ([totalKey, totalLabel, marriedKey, marriedLabel]) => (
            <React.Fragment key={totalKey}>
              <AppSelect
                label={totalLabel}
                value={form[totalKey]}
                options={withCurrent(SIBLING_COUNTS, original[totalKey])}
                onChange={value => {
                  setForm(current =>
                    withSiblingTotal(current, totalKey, value),
                  );
                  clear(totalKey, marriedKey);
                }}
                error={fieldErrors[totalKey]}
              />
              <AppSelect
                label={marriedLabel}
                value={form[marriedKey]}
                options={marriedChoices(form[totalKey], form[marriedKey])}
                disabled={form[totalKey] === '0'}
                onChange={setField(marriedKey)}
                error={fieldErrors[marriedKey]}
              />
            </React.Fragment>
          ),
        )}
      </View>

      <View style={styles.card}>
        <SectionTitle
          title="About Family"
          icon={Info}
          style={styles.cardTitle}
        />
        {text('about_family', 'About My Family', {
          placeholder: 'Tell others about your family',
          maxLength: 3000,
          multiline: true,
          textAlignVertical: 'top',
        })}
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
  cardTitle: { marginBottom: spacing.md },
  button: { marginTop: spacing.sm },
});
